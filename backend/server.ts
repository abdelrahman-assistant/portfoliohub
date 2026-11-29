/** Standalone Node backend for Portfolio Hub.
 *  Runs the same route handlers the Next app ships, on Fastify + Prisma,
 *  so the frontend can be pointed here without touching its own code. */
import Fastify from 'fastify'
import { dispatch, type RouteHandler } from './adapter'
import { ROUTES } from './routes.generated'

const PORT = Number(process.env.PORT || 4100)
const HOST = process.env.HOST || '0.0.0.0'

// Only the path prefixes listed here are served. Everything else 404s, so the
// backend can run beside the Next app without ever answering for it.
const PREFIXES = (process.env.BACKEND_PREFIXES || '/api')
  .split(',')
  .map((p) => p.trim())
  .filter(Boolean)

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] as const

const app = Fastify({ logger: { level: process.env.LOG_LEVEL || 'info' }, bodyLimit: 25 * 1024 * 1024 })

// Keep every body as a raw Buffer so the adapter can hand the route handler the
// exact bytes it expects. Fastify's built-in JSON parser would otherwise turn
// the body into an object and the handler's request.json() would see nothing.
for (const contentType of ['application/json', 'application/x-www-form-urlencoded', 'text/plain']) {
  app.addContentTypeParser(contentType, { parseAs: 'buffer' }, (_req, body, done) => done(null, body))
}
app.addContentTypeParser('*', { parseAs: 'buffer' }, (_req, body, done) => done(null, body))

// Behind a proxy the public host arrives in x-forwarded-host. The API is only
// reachable from our own proxies (127.0.0.1 / docker network), so trusting it
// here is what lets the same-origin CSRF check see the real public host.
app.addHook('onRequest', async (request) => {
  const forwarded = request.headers['x-forwarded-host']
  const host = Array.isArray(forwarded) ? forwarded[0] : forwarded
  if (host) request.headers.host = host
})

app.get('/__backend/health', async () => ({
  ok: true,
  service: 'portfoliohub-api',
  prefixes: PREFIXES,
  routes: app.printRoutes({ commonPrefix: false }).split('\n').length,
}))

let registered = 0

for (const entry of ROUTES) {
  const handlers = entry.handlers as Record<string, unknown>
  const covered = PREFIXES.some((p) => entry.url === p || entry.url.startsWith(p + '/'))
  if (!covered) continue

  for (const method of METHODS) {
    const fn = handlers[method] as RouteHandler | undefined
    if (typeof fn !== 'function') continue

    app.route({
      method,
      url: entry.url,
      handler: (request, reply) => {
        const params: Record<string, string | string[]> = {}
        for (const [key, value] of Object.entries(request.params as Record<string, unknown>)) {
          if (key === '*') continue
          if (typeof value === 'string') params[key] = value
        }
        if (entry.wildcard) {
          const rest = (request.params as Record<string, string>)['*'] || ''
          params[entry.wildcard] = rest.split('/').filter(Boolean)
        }
        return dispatch(request, reply, fn, params)
      },
    })
    registered++
  }
}

app
  .listen({ port: PORT, host: HOST })
  .then(() => app.log.info(`portfoliohub-api listening on ${HOST}:${PORT} — ${registered} handlers, prefixes ${PREFIXES.join(',')}`))
  .catch((err) => {
    app.log.error(err)
    process.exit(1)
  })
