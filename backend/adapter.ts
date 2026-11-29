/** Bridges Fastify's request/reply to the Web Request/Response the Next
 *  route handlers are written against, so route code runs unmodified. */
import type { FastifyReply, FastifyRequest } from 'fastify'
import { runWithRequest } from './shims/next-headers'
import { RedirectError } from './shims/next-navigation'

export type RouteHandler = (
  req: Request,
  ctx: { params: Promise<Record<string, string | string[]>> },
) => Promise<Response> | Response

const BODYLESS = new Set(['GET', 'HEAD', 'OPTIONS'])

export async function dispatch(
  request: FastifyRequest,
  reply: FastifyReply,
  handler: RouteHandler,
  params: Record<string, string | string[]>,
): Promise<void> {
  const headers = new Headers()
  for (const [key, value] of Object.entries(request.headers)) {
    if (typeof value === 'string') headers.set(key, value)
    else if (Array.isArray(value)) headers.set(key, value.join(', '))
  }

  const url = `http://${request.headers.host || 'localhost'}${request.raw.url || '/'}`
  const raw = request.body as Buffer | undefined
  const body = !BODYLESS.has(request.method) && raw && raw.length ? new Uint8Array(raw) : undefined

  const webRequest = new Request(url, { method: request.method, headers, body })
  const ctx = {
    cookieHeader: String(request.headers.cookie || ''),
    headers,
    setCookies: [] as string[],
  }

  let response: Response
  try {
    response = await runWithRequest(ctx, () => handler(webRequest, { params: Promise.resolve(params) }))
  } catch (err) {
    if (err instanceof RedirectError) {
      response = new Response(null, { status: 307, headers: { location: err.url } })
    } else if ((err as { status?: number })?.status === 404) {
      response = Response.json({ code: 'NOT_FOUND', message: 'Not found' }, { status: 404 })
    } else {
      request.log.error({ err }, 'route handler threw')
      response = Response.json({ code: 'INTERNAL', message: 'Something went wrong' }, { status: 500 })
    }
  }

  reply.status(response.status)
  response.headers.forEach((value, key) => {
    if (key.toLowerCase() === 'set-cookie') return
    reply.header(key, value)
  })
  const fromResponse = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : []
  for (const cookie of [...fromResponse, ...ctx.setCookies]) reply.header('set-cookie', cookie)

  const payload = response.body ? Buffer.from(await response.arrayBuffer()) : null
  reply.send(payload && payload.length ? payload : null)
}
