import crypto from 'crypto'
import { prisma } from '@/lib/prisma'
import { getAppUrl } from '@/lib/urls'

/**
 * AI connections (MCP) for Portfolio Hub: a small OAuth 2.1 authorization
 * server (public clients, PKCE S256, dynamic client registration) plus
 * personal access tokens. Every token belongs to exactly one user; the MCP
 * endpoint runs each tool as that user through the same server actions the
 * builder uses, so ownership, plan limits and the admin lock-out all hold.
 */

export const MCP_SCOPE = 'portfoliohub'
export const ACCESS_TTL_MS = 60 * 60 * 1000 // 1 hour
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000 // 30 days
const CODE_TTL_MS = 5 * 60 * 1000 // 5 minutes
export const TOKEN_PREFIX = 'phk_'
const REFRESH_PREFIX = 'phkr_'

export function appBase(): string {
  return getAppUrl().replace(/\/+$/, '')
}

export function hashToken(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex')
}

function rand(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url')
}

function sha256b64url(value: string) {
  return crypto.createHash('sha256').update(value).digest('base64url')
}

/** https anywhere, or http only for a loopback host (desktop apps like Claude Code). */
export function isAllowedRedirect(value: string): boolean {
  try {
    const u = new URL(value)
    if (u.username || u.password || u.hash) return false
    if (u.protocol === 'https:') return true
    if (u.protocol === 'http:') return ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)
    return false
  } catch {
    return false
  }
}

async function issueTokens(input: {
  userId: string
  clientId: string | null
  clientName: string | null
  kind?: 'access' | 'pat'
  label?: string | null
}) {
  const access = `${TOKEN_PREFIX}${rand()}`
  const refresh = input.kind === 'pat' ? null : `${REFRESH_PREFIX}${rand()}`
  const now = Date.now()
  await prisma.mcpToken.create({
    data: {
      tokenHash: hashToken(access),
      kind: input.kind ?? 'access',
      userId: input.userId,
      clientId: input.clientId,
      clientName: input.clientName,
      scope: MCP_SCOPE,
      label: input.label ?? null,
      expiresAt: input.kind === 'pat' ? null : new Date(now + ACCESS_TTL_MS),
    },
  })
  if (refresh) {
    await prisma.mcpToken.create({
      data: {
        tokenHash: hashToken(refresh),
        kind: 'refresh',
        userId: input.userId,
        clientId: input.clientId,
        clientName: input.clientName,
        scope: MCP_SCOPE,
        expiresAt: new Date(now + REFRESH_TTL_MS),
      },
    })
  }
  return {
    access_token: access,
    token_type: 'Bearer',
    expires_in: Math.floor(ACCESS_TTL_MS / 1000),
    refresh_token: refresh ?? undefined,
    scope: MCP_SCOPE,
  }
}

/** Validate a bearer token (access token or personal access token) and return its user. */
export async function validateMcpToken(token: string) {
  if (!token.startsWith(TOKEN_PREFIX)) return null
  const row = await prisma.mcpToken.findUnique({ where: { tokenHash: hashToken(token) } })
  if (!row || row.kind === 'refresh' || row.revokedAt) return null
  if (row.expiresAt && row.expiresAt < new Date()) return null
  const user = await prisma.user.findUnique({ where: { id: row.userId } })
  // Same rule as a browser session: suspended users lose access immediately.
  if (!user || user.status !== 'ACTIVE') return null
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60_000) {
    await prisma.mcpToken.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } }).catch(() => {})
  }
  return { user, tokenId: row.id, clientName: row.clientName ?? row.label ?? null }
}

export async function oauthRegister(input: { client_name?: string; redirect_uris?: unknown }) {
  const uris = Array.isArray(input?.redirect_uris) ? input.redirect_uris.filter((u): u is string => typeof u === 'string') : []
  if (!uris.length) throw new Error('redirect_uris is required')
  if (uris.length > 10) throw new Error('Too many redirect URIs')
  for (const uri of uris) if (!isAllowedRedirect(uri)) throw new Error('Invalid redirect URI (https, or http on localhost only)')
  const name = String(input?.client_name || 'AI assistant').replace(/[<>]/g, '').slice(0, 120)
  const client = await prisma.mcpClient.create({
    data: { clientId: `mcpc_${rand(16)}`, clientName: name, redirectUris: uris },
  })
  return {
    client_id: client.clientId,
    client_name: client.clientName,
    redirect_uris: client.redirectUris,
    token_endpoint_auth_method: 'none',
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
  }
}

export async function oauthClientInfo(clientId: string) {
  const client = await prisma.mcpClient.findUnique({ where: { clientId: String(clientId || '') } })
  if (!client) return null
  return { clientId: client.clientId, clientName: client.clientName, redirectUris: client.redirectUris }
}

/** Mint a one-time code for the signed-in user and return the client redirect URL. */
export async function oauthAuthorize(
  userId: string,
  input: { client_id?: string; redirect_uri?: string; code_challenge?: string; code_challenge_method?: string; state?: string },
) {
  const clientId = String(input?.client_id || '')
  const redirectUri = String(input?.redirect_uri || '')
  const challenge = String(input?.code_challenge || '')
  const method = String(input?.code_challenge_method || 'S256')
  if (!clientId || !redirectUri) throw new Error('Missing client')
  if (method !== 'S256') throw new Error('Only S256 PKCE is supported')
  if (challenge.length < 32) throw new Error('Missing PKCE challenge')

  const client = await prisma.mcpClient.findUnique({ where: { clientId } })
  if (!client) throw new Error('Unknown client')
  if (!client.redirectUris.includes(redirectUri)) throw new Error('Redirect URI not registered')

  const code = rand(32)
  await prisma.mcpAuthCode.create({
    data: {
      codeHash: hashToken(code),
      clientId: client.clientId,
      userId,
      redirectUri,
      codeChallenge: challenge,
      scope: MCP_SCOPE,
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
    },
  })
  const url = new URL(redirectUri)
  url.searchParams.set('code', code)
  if (input?.state) url.searchParams.set('state', String(input.state))
  return { redirectUrl: url.toString(), clientName: client.clientName }
}

export async function oauthToken(input: Record<string, unknown>) {
  const grant = String(input?.grant_type || '')

  if (grant === 'authorization_code') {
    const code = String(input?.code || '')
    const verifier = String(input?.code_verifier || '')
    const redirectUri = String(input?.redirect_uri || '')
    const clientId = String(input?.client_id || '')
    if (!code || !verifier || !clientId) throw new Error('invalid_request')

    const row = await prisma.mcpAuthCode.findUnique({ where: { codeHash: hashToken(code) } })
    if (!row || row.consumedAt || row.expiresAt < new Date()) throw new Error('invalid_grant')
    if (row.clientId !== clientId || row.redirectUri !== redirectUri) throw new Error('invalid_grant')
    if (sha256b64url(verifier) !== row.codeChallenge) throw new Error('invalid_grant')

    // Single use: only one concurrent exchange can flip consumedAt from null.
    const claimed = await prisma.mcpAuthCode.updateMany({
      where: { id: row.id, consumedAt: null },
      data: { consumedAt: new Date() },
    })
    if (claimed.count !== 1) throw new Error('invalid_grant')
    const client = await prisma.mcpClient.findUnique({ where: { clientId } })
    return issueTokens({ userId: row.userId, clientId, clientName: client?.clientName ?? null })
  }

  if (grant === 'refresh_token') {
    const refresh = String(input?.refresh_token || '')
    if (!refresh) throw new Error('invalid_request')
    const row = await prisma.mcpToken.findUnique({ where: { tokenHash: hashToken(refresh) } })
    if (!row || row.kind !== 'refresh' || row.revokedAt) throw new Error('invalid_grant')
    if (row.expiresAt && row.expiresAt < new Date()) throw new Error('invalid_grant')
    if (input?.client_id && row.clientId && String(input.client_id) !== row.clientId) throw new Error('invalid_grant')
    const claimed = await prisma.mcpToken.updateMany({ where: { id: row.id, revokedAt: null }, data: { revokedAt: new Date() } })
    if (claimed.count !== 1) throw new Error('invalid_grant')
    return issueTokens({ userId: row.userId, clientId: row.clientId, clientName: row.clientName })
  }

  throw new Error('unsupported_grant_type')
}

export async function oauthRevoke(token: string) {
  if (!token) return
  await prisma.mcpToken.updateMany({ where: { tokenHash: hashToken(token), revokedAt: null }, data: { revokedAt: new Date() } })
}

// ---------------- connected apps (account page) ----------------

export async function listConnectedApps(userId: string) {
  const rows = await prisma.mcpToken.findMany({ where: { userId, revokedAt: null }, orderBy: { createdAt: 'desc' } })
  const now = Date.now()
  const live = rows.filter((r) => !r.expiresAt || r.expiresAt.getTime() > now)
  type App = {
    key: string
    clientIds: string[]
    tokenId: string | null
    name: string
    kind: 'app' | 'token'
    createdAt: string
    lastUsedAt: string | null
  }
  const apps = new Map<string, App>()
  for (const r of live) {
    const name = (r.clientName || r.label || 'Connected app').trim()
    const key = r.kind === 'pat' ? `pat:${r.id}` : `app:${name.toLowerCase()}`
    const existing = apps.get(key)
    if (existing) {
      if (r.clientId && !existing.clientIds.includes(r.clientId)) existing.clientIds.push(r.clientId)
      if (r.lastUsedAt && (!existing.lastUsedAt || r.lastUsedAt.toISOString() > existing.lastUsedAt)) {
        existing.lastUsedAt = r.lastUsedAt.toISOString()
      }
      continue
    }
    apps.set(key, {
      key,
      clientIds: r.clientId ? [r.clientId] : [],
      tokenId: r.kind === 'pat' ? r.id : null,
      name,
      kind: r.kind === 'pat' ? 'token' : 'app',
      createdAt: r.createdAt.toISOString(),
      lastUsedAt: r.lastUsedAt ? r.lastUsedAt.toISOString() : null,
    })
  }
  const calls = await prisma.mcpToolCall.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 10 })
  return {
    apps: [...apps.values()],
    recentCalls: calls.map((c) => ({
      id: c.id,
      tool: c.tool,
      clientName: c.clientName,
      ok: c.ok,
      createdAt: c.createdAt.toISOString(),
    })),
  }
}

export async function revokeConnectedApp(userId: string, input: { clientIds?: string[]; tokenId?: string | null }) {
  const now = new Date()
  if (input.tokenId) {
    await prisma.mcpToken.updateMany({ where: { id: input.tokenId, userId, revokedAt: null }, data: { revokedAt: now } })
    return
  }
  const ids = (input.clientIds || []).map(String).filter(Boolean)
  if (!ids.length) throw new Error('Nothing to revoke')
  await prisma.mcpToken.updateMany({ where: { userId, clientId: { in: ids }, revokedAt: null }, data: { revokedAt: now } })
}

export async function createPersonalToken(userId: string, label: string) {
  const clean = String(label || 'Personal token').replace(/[<>]/g, '').slice(0, 80) || 'Personal token'
  const live = await prisma.mcpToken.count({ where: { userId, kind: 'pat', revokedAt: null } })
  if (live >= 5) throw new Error('You already have 5 personal tokens. Revoke one first.')
  const tokens = await issueTokens({ userId, clientId: null, clientName: clean, kind: 'pat', label: clean })
  return { token: tokens.access_token, label: clean }
}

export async function recordToolCall(userId: string, clientName: string | null, tool: string, ok: boolean, detail?: string | null) {
  try {
    await prisma.mcpToolCall.create({
      data: { userId, clientName, tool: tool.slice(0, 80), ok, detail: detail ? detail.slice(0, 300) : null },
    })
  } catch {
    /* audit must never break a tool call */
  }
}
