/**
 * `next/headers` shim for the standalone Node backend.
 * Cookies/headers are read from the in-flight request held in AsyncLocalStorage,
 * and Set-Cookie calls are collected for the adapter to write on the response.
 */
import { AsyncLocalStorage } from 'node:async_hooks'

export interface CookieOpts {
  maxAge?: number
  expires?: Date
  path?: string
  domain?: string
  secure?: boolean
  httpOnly?: boolean
  sameSite?: 'lax' | 'strict' | 'none' | boolean
}

export interface RequestContext {
  cookieHeader: string
  headers: Headers
  setCookies: string[]
}

const storage = new AsyncLocalStorage<RequestContext>()

export function runWithRequest<T>(ctx: RequestContext, fn: () => T): T {
  return storage.run(ctx, fn)
}

export function currentContext(): RequestContext | undefined {
  return storage.getStore()
}

function serialize(name: string, value: string, opts: CookieOpts = {}): string {
  const parts = [`${name}=${encodeURIComponent(value)}`]
  parts.push(`Path=${opts.path || '/'}`)
  if (opts.maxAge !== undefined) parts.push(`Max-Age=${Math.floor(opts.maxAge)}`)
  if (opts.expires) parts.push(`Expires=${opts.expires.toUTCString()}`)
  if (opts.domain) parts.push(`Domain=${opts.domain}`)
  if (opts.httpOnly) parts.push('HttpOnly')
  if (opts.secure) parts.push('Secure')
  if (opts.sameSite) {
    const v = opts.sameSite === true ? 'strict' : String(opts.sameSite).toLowerCase()
    parts.push(`SameSite=${v.charAt(0).toUpperCase()}${v.slice(1)}`)
  }
  return parts.join('; ')
}

function parseCookies(header: string): Map<string, string> {
  const out = new Map<string, string>()
  for (const chunk of header.split(';')) {
    const idx = chunk.indexOf('=')
    if (idx < 0) continue
    const k = chunk.slice(0, idx).trim()
    const v = chunk.slice(idx + 1).trim()
    if (k) out.set(k, decodeURIComponent(v))
  }
  return out
}

function store(ctx: RequestContext) {
  const jar = parseCookies(ctx.cookieHeader || '')
  return {
    get(name: string) {
      const value = jar.get(name)
      return value === undefined ? undefined : { name, value }
    },
    getAll() {
      return [...jar.entries()].map(([name, value]) => ({ name, value }))
    },
    has(name: string) {
      return jar.has(name)
    },
    set(name: string, value: string, opts?: CookieOpts) {
      jar.set(name, value)
      ctx.setCookies.push(serialize(name, value, opts))
    },
    delete(name: string) {
      jar.delete(name)
      ctx.setCookies.push(serialize(name, '', { maxAge: 0, path: '/', httpOnly: true }))
    },
  }
}

export async function cookies() {
  const ctx = storage.getStore()
  if (!ctx) throw new Error('cookies() was called outside of a request')
  return store(ctx)
}

export async function headers(): Promise<Headers> {
  const ctx = storage.getStore()
  if (!ctx) throw new Error('headers() was called outside of a request')
  return ctx.headers
}

export async function draftMode() {
  return { isEnabled: false, enable() {}, disable() {} }
}
