import crypto from 'crypto'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

// XPay (xpay.app) hosted-checkout integration, test/live switchable from
// admin settings. Keys live in system_settings (entered via the admin UI),
// never in env files or the repo. Secret keys are write-only: the admin API
// never returns them after save.

const API_BASE = 'https://api.xpay.app'

export type XpayMode = 'test' | 'live'

const KEYS = {
  enabled: 'xpay.enabled',
  mode: 'xpay.mode',
  testPublishableKey: 'xpay.testPublishableKey',
  testSecretKey: 'xpay.testSecretKey',
  testWebhookSecret: 'xpay.testWebhookSecret',
  testWebhookEndpointId: 'xpay.testWebhookEndpointId',
  livePublishableKey: 'xpay.livePublishableKey',
  liveSecretKey: 'xpay.liveSecretKey',
  liveWebhookSecret: 'xpay.liveWebhookSecret',
  liveWebhookEndpointId: 'xpay.liveWebhookEndpointId',
} as const

async function readValue(key: string): Promise<unknown> {
  const row = await prisma.systemSetting.findUnique({ where: { key } }).catch(() => null)
  return row?.value
}

export async function setXpayValue(key: string, value: unknown): Promise<void> {
  await prisma.systemSetting.upsert({
    where: { key },
    create: { key, value: value as Prisma.InputJsonValue, type: 'json' },
    update: { value: value as Prisma.InputJsonValue },
  })
}

function asString(v: unknown): string {
  return typeof v === 'string' ? v : ''
}

export interface XpaySettings {
  enabled: boolean
  mode: XpayMode
  publishableKey: string
  secretKey: string
  webhookSecret: string
  webhookEndpointId: string
}

export interface XpayModeStatus {
  publishableKey: string
  secretSet: boolean
  webhookSet: boolean
}

// Settings for the ACTIVE mode (what checkout/webhook use).
export async function getXpaySettings(): Promise<XpaySettings> {
  const [enabled, mode] = await Promise.all([readValue(KEYS.enabled), readValue(KEYS.mode)])
  const m: XpayMode = mode === 'live' ? 'live' : 'test'
  const [pk, sk, whsec, whid] = await Promise.all([
    readValue(m === 'live' ? KEYS.livePublishableKey : KEYS.testPublishableKey),
    readValue(m === 'live' ? KEYS.liveSecretKey : KEYS.testSecretKey),
    readValue(m === 'live' ? KEYS.liveWebhookSecret : KEYS.testWebhookSecret),
    readValue(m === 'live' ? KEYS.liveWebhookEndpointId : KEYS.testWebhookEndpointId),
  ])
  return {
    enabled: enabled === true,
    mode: m,
    publishableKey: asString(pk),
    secretKey: asString(sk),
    webhookSecret: asString(whsec),
    webhookEndpointId: asString(whid),
  }
}

// Masked per-mode status for the admin UI (secrets never leave the server).
export async function getXpayAdminStatus(): Promise<{
  enabled: boolean
  mode: XpayMode
  test: XpayModeStatus
  live: XpayModeStatus
}> {
  const [enabled, mode, tpk, tsk, twh, lpk, lsk, lwh] = await Promise.all([
    readValue(KEYS.enabled),
    readValue(KEYS.mode),
    readValue(KEYS.testPublishableKey),
    readValue(KEYS.testSecretKey),
    readValue(KEYS.testWebhookSecret),
    readValue(KEYS.livePublishableKey),
    readValue(KEYS.liveSecretKey),
    readValue(KEYS.liveWebhookSecret),
  ])
  return {
    enabled: enabled === true,
    mode: mode === 'live' ? 'live' : 'test',
    test: {
      publishableKey: asString(tpk),
      secretSet: asString(tsk).startsWith('sk_test_'),
      webhookSet: asString(twh).startsWith('whsec_'),
    },
    live: {
      publishableKey: asString(lpk),
      secretSet: asString(lsk).startsWith('sk_live_'),
      webhookSet: asString(lwh).startsWith('whsec_'),
    },
  }
}

// Changing a mode's secret key invalidates its stored webhook credentials.
export async function clearXpayWebhook(mode: XpayMode): Promise<void> {
  await setXpayValue(mode === 'live' ? KEYS.liveWebhookSecret : KEYS.testWebhookSecret, '')
  await setXpayValue(mode === 'live' ? KEYS.liveWebhookEndpointId : KEYS.testWebhookEndpointId, '')
}

async function xpayApi<T>(secretKey: string, path: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T | null }> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
    })
    const data = (await res.json().catch(() => null)) as T | null
    return { ok: res.ok, status: res.status, data }
  } catch {
    return { ok: false, status: 0, data: null }
  }
}

// Public origin of this deployment: behind the proxy the request URL is the
// container's internal address, so rebuild it from the forwarded headers.
export function requestOrigin(req: Request): string {
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host')
  if (!host) return new URL(req.url).origin
  // The proxy may forward an internal http scheme; the app is only ever
  // served over https publicly, so pin https for any non-local host.
  const local = /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(host)
  const proto = local ? (req.headers.get('x-forwarded-proto') || 'http') : 'https'
  return `${proto}://${host}`
}

// Create the webhook endpoint for the active mode once, storing the one-time
// signing secret. Called lazily before the first checkout session so a paid
// payment can never arrive without a verified webhook behind it.
export async function ensureXpayWebhook(origin: string): Promise<{ ok: boolean; error?: string }> {
  const s = await getXpaySettings()
  if (!s.secretKey) return { ok: false, error: 'no secret key' }
  const url = `${origin}/api/webhooks/xpay`
  if (s.webhookSecret && s.webhookEndpointId) {
    // A stored endpoint is only good while it points at this origin: a move
    // (domain change, wrong origin at creation) means re-create it.
    const existing = await xpayApi<{ url?: string }>(s.secretKey, `/webhook-endpoints/${s.webhookEndpointId}`)
    if (existing.ok && existing.data?.url === url) return { ok: true }
    if (existing.ok && existing.data?.url && existing.data.url !== url) {
      await clearXpayWebhook(s.mode)
    } else if (!existing.ok) {
      return { ok: true } // cannot verify; trust the stored credentials
    }
  }

  const created = await xpayApi<{ id?: string; secret?: string }>(s.secretKey, '/webhook-endpoints', {
    method: 'POST',
    body: JSON.stringify({
      url,
      description: `PortfolioHub subscriptions (${s.mode})`,
      enabledEvents: ['checkout.session.completed'],
    }),
  })
  if (!created.ok || !created.data?.id || !created.data?.secret) {
    return { ok: false, error: `webhook endpoint create failed (${created.status})` }
  }
  await setXpayValue(s.mode === 'live' ? KEYS.liveWebhookSecret : KEYS.testWebhookSecret, created.data.secret)
  await setXpayValue(s.mode === 'live' ? KEYS.liveWebhookEndpointId : KEYS.testWebhookEndpointId, created.data.id)
  return { ok: true }
}

export interface XpayCheckoutSession {
  id?: string
  url?: string
  status?: string
  paymentStatus?: string
  amountTotal?: number
  paymentIntentId?: string | null
  metadata?: Record<string, unknown>
}

export async function createXpayCheckoutSession(
  secretKey: string,
  body: Record<string, unknown>,
): Promise<{ ok: boolean; status: number; session: XpayCheckoutSession | null }> {
  const res = await xpayApi<XpayCheckoutSession>(secretKey, '/checkout/sessions', {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return { ok: res.ok, status: res.status, session: res.data }
}

// XPay-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of `${t}.${rawBody}`>.
// 5-minute replay window, timing-safe compare.
export function verifyXpaySignature(rawBody: string, header: string | null, secret: string): boolean {
  if (!header || !secret) return false
  const fields: Record<string, string> = {}
  for (const part of header.split(',')) {
    const idx = part.indexOf('=')
    if (idx > 0) fields[part.slice(0, idx).trim()] = part.slice(idx + 1).trim()
  }
  const t = fields['t']
  const v1 = fields['v1']
  if (!t || !v1) return false
  const ts = Number(t)
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) return false
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${rawBody}`).digest('hex')
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(v1, 'utf8')
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}
