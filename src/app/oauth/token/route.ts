import { oauthToken } from '@/lib/mcp/core'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type, authorization',
}
const HEADERS = { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' }
const OAUTH_ERRORS = new Set(['invalid_request', 'invalid_grant', 'invalid_client', 'unsupported_grant_type'])

function oauthError(code: string, status = 400) {
  const known = OAUTH_ERRORS.has(code) ? code : 'invalid_request'
  return new Response(JSON.stringify({ error: known, error_description: known }), { status, headers: HEADERS })
}

export async function POST(req: Request) {
  const rl = await checkRateLimit(`mcp-token:ip:${getClientIp(req)}`, 120, 60 * 1000)
  if (!rl.allowed) return oauthError('invalid_request', 429)

  let input: Record<string, unknown> = {}
  try {
    if ((req.headers.get('content-type') || '').includes('application/json')) {
      input = (await req.json()) as Record<string, unknown>
    } else {
      const form = await req.formData()
      input = Object.fromEntries([...form.entries()].map(([k, v]) => [k, typeof v === 'string' ? v : '']))
    }
  } catch {
    return oauthError('invalid_request')
  }
  try {
    return new Response(JSON.stringify(await oauthToken(input)), { status: 200, headers: HEADERS })
  } catch (err) {
    return oauthError(err instanceof Error ? err.message : 'invalid_request')
  }
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS })
}
