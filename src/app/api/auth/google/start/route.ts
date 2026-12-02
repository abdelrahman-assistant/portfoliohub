import { NextResponse } from 'next/server'
import { requestOrigin } from '@/lib/xpay'
import { getGoogleConfig, googleRedirectUri, newPkce, GOOGLE_COOKIE, b64url } from '@/lib/google-auth'
import { getSafeRedirect } from '@/lib/urls'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import crypto from 'crypto'

// GET /api/auth/google/start?redirect=/path — begins the Google sign-in flow.
export async function GET(req: Request) {
  const origin = requestOrigin(req)
  const fail = (code: string) => NextResponse.redirect(new URL(`/login?error=${code}`, origin))

  const limit = await checkRateLimit(`google:start:${getClientIp(req)}`, 30, 60 * 1000)
  if (!limit.allowed) return fail('google_failed')

  const cfg = await getGoogleConfig()
  if (!cfg.ready) return fail('google_unavailable')

  const url = new URL(req.url)
  const redirect = getSafeRedirect(url.searchParams.get('redirect'), '/profile/builder')
  const state = b64url(crypto.randomBytes(24))
  const { verifier, challenge } = newPkce()

  const auth = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  auth.searchParams.set('client_id', cfg.clientId)
  auth.searchParams.set('redirect_uri', googleRedirectUri(origin))
  auth.searchParams.set('response_type', 'code')
  auth.searchParams.set('scope', 'openid email profile')
  auth.searchParams.set('state', state)
  auth.searchParams.set('code_challenge', challenge)
  auth.searchParams.set('code_challenge_method', 'S256')
  auth.searchParams.set('prompt', 'select_account')

  const res = NextResponse.redirect(auth.toString())
  res.cookies.set(GOOGLE_COOKIE, JSON.stringify({ state, verifier, redirect }), {
    httpOnly: true,
    sameSite: 'lax',
    secure: origin.startsWith('https://'),
    path: '/api/auth/google',
    maxAge: 600,
  })
  return res
}
