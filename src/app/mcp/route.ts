import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { runAsUser } from '@/lib/auth'
import { appBase, recordToolCall, validateMcpToken, TOKEN_PREFIX } from '@/lib/mcp/core'
import { MCP_INSTRUCTIONS, TOOLS } from '@/lib/mcp/tools'
import { checkRateLimit } from '@/lib/rate-limit'

/**
 * Portfolio Hub MCP endpoint (Model Context Protocol, Streamable HTTP, stateless).
 *
 * Auth: `Authorization: Bearer phk_...` (OAuth access token or personal token
 * minted by this app). Each tool runs as the token's user through the builder's
 * own server actions, so a token only ever reaches its owner's portfolio.
 */

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, GET, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, mcp-session-id, mcp-protocol-version',
  'access-control-expose-headers': 'mcp-session-id',
}

function unauthorized(status = 401, message = 'Unauthorized') {
  return new Response(JSON.stringify({ jsonrpc: '2.0', error: { code: -32001, message }, id: null }), {
    status,
    headers: {
      ...CORS,
      'content-type': 'application/json',
      'www-authenticate': `Bearer resource_metadata="${appBase()}/.well-known/oauth-protected-resource"`,
    },
  })
}

type Acting = NonNullable<Awaited<ReturnType<typeof validateMcpToken>>>

function buildServer(acting: Acting) {
  const server = new McpServer({ name: 'portfolio-hub', version: '1.0.0' }, { instructions: MCP_INSTRUCTIONS })
  for (const def of TOOLS) {
    server.registerTool(def.name, { description: def.description, inputSchema: def.shape }, async (args: Record<string, unknown>) => {
      try {
        const rl = await checkRateLimit(`mcp-tool:${acting.tokenId}`, 120, 60 * 1000)
        if (!rl.allowed) throw new Error('Too many requests. Wait a minute and try again.')
        const result = await runAsUser(acting.user, () =>
          def.run(args ?? {}, { id: acting.user.id, email: acting.user.email }),
        )
        void recordToolCall(acting.user.id, acting.clientName, def.name, true)
        return { content: [{ type: 'text' as const, text: typeof result === 'string' ? result : JSON.stringify(result, null, 2) }] }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Tool failed'
        void recordToolCall(acting.user.id, acting.clientName, def.name, false, message)
        return { content: [{ type: 'text' as const, text: `Error: ${message}` }], isError: true }
      }
    })
  }
  return server
}

export async function POST(req: Request) {
  const header = req.headers.get('authorization') || ''
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : ''
  if (!token.startsWith(TOKEN_PREFIX)) return unauthorized()
  const acting = await validateMcpToken(token)
  if (!acting) return unauthorized()
  // Same lock-out as the builder: admin accounts have no portfolio.
  if (acting.user.isAdmin) return unauthorized(403, 'Admin accounts cannot use AI connections')

  const server = buildServer(acting)
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    maxRequestBodySize: 14 * 1024 * 1024,
  })
  await server.connect(transport)
  const res = await transport.handleRequest(req)
  for (const [k, v] of Object.entries(CORS)) res.headers.set(k, v)
  return res
}

export async function GET() {
  return new Response(JSON.stringify({ error: 'Use POST with an MCP client' }), {
    status: 405,
    headers: { ...CORS, allow: 'POST', 'content-type': 'application/json' },
  })
}

export async function DELETE() {
  return new Response(null, { status: 204, headers: CORS })
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS })
}
