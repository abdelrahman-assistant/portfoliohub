'use server'

import { getCurrentUser } from '@/lib/auth'
import {
  oauthAuthorize,
  listConnectedApps as listApps,
  revokeConnectedApp as revokeApp,
  createPersonalToken as createToken,
} from '@/lib/mcp/core'

async function requireCustomer() {
  const user = await getCurrentUser()
  if (!user) throw new Error('Unauthorized')
  if (user.isAdmin) throw new Error('Admin accounts cannot connect AI apps')
  return user
}

/** Consent screen: exchange the signed-in browser session for a one-time OAuth code. */
export async function approveMcpConnection(input: {
  client_id: string
  redirect_uri: string
  code_challenge: string
  code_challenge_method: string
  state?: string
}): Promise<{ redirectUrl: string }> {
  const user = await requireCustomer()
  const { redirectUrl } = await oauthAuthorize(user.id, input)
  return { redirectUrl }
}

export async function getConnectedApps() {
  const user = await requireCustomer()
  return listApps(user.id)
}

export async function revokeConnectedApp(input: { clientIds?: string[]; tokenId?: string | null }) {
  const user = await requireCustomer()
  await revokeApp(user.id, input)
}

export async function createPersonalToken(label: string) {
  const user = await requireCustomer()
  return createToken(user.id, label)
}
