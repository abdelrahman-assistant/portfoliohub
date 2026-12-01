import { oauthRevoke } from '@/lib/mcp/core'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type, authorization',
}

export async function POST(req: Request) {
  let token = ''
  try {
    if ((req.headers.get('content-type') || '').includes('application/json')) {
      token = String(((await req.json()) as Record<string, unknown>)?.token || '')
    } else {
      token = String((await req.formData()).get('token') || '')
    }
    await oauthRevoke(token)
  } catch {
    /* RFC 7009: revocation is idempotent and always answers 200 */
  }
  return new Response(null, { status: 200, headers: CORS })
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS })
}
