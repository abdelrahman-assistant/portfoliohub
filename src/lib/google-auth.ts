import crypto from 'crypto'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

// "Continue with Google" (OAuth 2.0 authorization code + PKCE). The client id
// and secret live in system_settings (entered by the owner in admin settings),
// never in env files or the repo. The secret is write-only: the admin API
// never returns it after save.

export const GOOGLE_KEYS = {
  enabled: 'google.enabled',
  clientId: 'google.clientId',
  clientSecret: 'google.clientSecret',
} as const

export const GOOGLE_COOKIE = 'ph_google_oauth'

async function readValue(key: string): Promise<unknown> {
  const row = await prisma.systemSetting.findUnique({ where: { key } }).catch(() => null)
  return row?.value
}

export async function setGoogleValue(key: string, value: unknown): Promise<void> {
  await prisma.systemSetting.upsert({
    where: { key },
    create: { key, value: value as Prisma.InputJsonValue, type: 'json' },
    update: { value: value as Prisma.InputJsonValue },
  })
}

const str = (v: unknown) => (typeof v === 'string' ? v : '')

export async function getGoogleConfig() {
  const [enabled, clientId, clientSecret] = await Promise.all([
    readValue(GOOGLE_KEYS.enabled),
    readValue(GOOGLE_KEYS.clientId),
    readValue(GOOGLE_KEYS.clientSecret),
  ])
  const id = str(clientId)
  const secret = str(clientSecret)
  return {
    enabled: enabled === true,
    clientId: id,
    clientSecret: secret,
    ready: enabled === true && id !== '' && secret !== '',
  }
}

export async function getGoogleAdminStatus() {
  const c = await getGoogleConfig()
  return { enabled: c.enabled, clientId: c.clientId, secretSet: c.clientSecret !== '' }
}

export function b64url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function newPkce() {
  const verifier = b64url(crypto.randomBytes(48))
  const challenge = b64url(crypto.createHash('sha256').update(verifier).digest())
  return { verifier, challenge }
}

export function googleRedirectUri(origin: string): string {
  return `${origin}/api/auth/google/callback`
}

export interface GoogleProfile {
  sub: string
  email: string
  emailVerified: boolean
  name: string
  picture: string
}

export async function exchangeGoogleCode(opts: {
  code: string
  verifier: string
  redirectUri: string
  clientId: string
  clientSecret: string
}): Promise<GoogleProfile | null> {
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: opts.code,
      client_id: opts.clientId,
      client_secret: opts.clientSecret,
      redirect_uri: opts.redirectUri,
      grant_type: 'authorization_code',
      code_verifier: opts.verifier,
    }),
  })
  if (!tokenRes.ok) {
    console.error('[google-auth] token exchange failed', tokenRes.status)
    return null
  }
  const tokens = (await tokenRes.json().catch(() => null)) as { access_token?: string } | null
  if (!tokens?.access_token) return null
  const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  })
  if (!infoRes.ok) return null
  const info = (await infoRes.json().catch(() => null)) as Record<string, unknown> | null
  if (!info || typeof info.sub !== 'string' || typeof info.email !== 'string') return null
  return {
    sub: info.sub,
    email: info.email.trim().toLowerCase(),
    emailVerified: info.email_verified === true,
    name: str(info.name),
    picture: str(info.picture),
  }
}
