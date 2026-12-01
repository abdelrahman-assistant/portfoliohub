import { oauthRegister } from '@/lib/mcp/core'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type, authorization',
}

export async function POST(req: Request) {
  const rl = await checkRateLimit(`mcp-register:ip:${getClientIp(req)}`, 30, 60 * 60 * 1000)
  if (!rl.allowed) {
    return new Response(JSON.stringify({ error: 'invalid_client_metadata', error_description: 'Too many registrations' }), {
      status: 429,
      headers: { ...CORS, 'content-type': 'application/json' },
    })
  }
  let body: Record<string, unknown> = {}
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return new Response(JSON.stringify({ error: 'invalid_client_metadata' }), {
      status: 400,
      headers: { ...CORS, 'content-type': 'application/json' },
    })
  }
  try {
    const client = await oauthRegister(body as { client_name?: string; redirect_uris?: unknown })
    return new Response(JSON.stringify(client), {
      status: 201,
      headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'registration failed'
    return new Response(JSON.stringify({ error: 'invalid_client_metadata', error_description: message }), {
      status: 400,
      headers: { ...CORS, 'content-type': 'application/json' },
    })
  }
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS })
}
