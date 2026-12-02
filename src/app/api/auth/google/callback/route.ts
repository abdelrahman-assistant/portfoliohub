import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { createSession, createUser, SESSION_EXPIRES_IN } from '@/lib/auth'
import { SESSION_COOKIE_NAME } from '@/lib/session-cookie'
import { ensurePersonalWorkspace } from '@/lib/workspaces'
import { requestOrigin } from '@/lib/xpay'
import { exchangeGoogleCode, getGoogleConfig, googleRedirectUri, GOOGLE_COOKIE } from '@/lib/google-auth'
import { getSafeRedirect } from '@/lib/urls'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

// GET /api/auth/google/callback — finishes Google sign-in.
// - Known Google account (metadata.googleSub) -> sign in.
// - Existing email account -> link it (Google must report the email verified);
//   admin accounts are never auto-linked.
// - New email -> create an account (same setup as normal registration).
export async function GET(req: Request) {
  const origin = requestOrigin(req)
  const to = (path: string) => {
    const res = NextResponse.redirect(new URL(path, origin))
    res.cookies.set(GOOGLE_COOKIE, '', { path: '/api/auth/google', maxAge: 0 })
    return res
  }
  const fail = (code: string) => to(`/login?error=${code}`)

  try {
    const limit = await checkRateLimit(`google:cb:${getClientIp(req)}`, 30, 60 * 1000)
    if (!limit.allowed) return fail('google_failed')

    const url = new URL(req.url)
    if (url.searchParams.get('error')) return fail('google_cancelled')
    const code = url.searchParams.get('code')
    const state = url.searchParams.get('state')

    const cookieHeader = req.headers.get('cookie') || ''
    const raw = cookieHeader.split(/;\s*/).find((c) => c.startsWith(`${GOOGLE_COOKIE}=`))?.slice(GOOGLE_COOKIE.length + 1)
    let saved: { state?: string; verifier?: string; redirect?: string } | null = null
    try {
      saved = raw ? JSON.parse(decodeURIComponent(raw)) : null
    } catch {
      saved = null
    }
    if (!code || !state || !saved?.state || !saved.verifier || saved.state !== state) return fail('google_failed')

    const cfg = await getGoogleConfig()
    if (!cfg.ready) return fail('google_unavailable')

    const profile = await exchangeGoogleCode({
      code,
      verifier: saved.verifier,
      redirectUri: googleRedirectUri(origin),
      clientId: cfg.clientId,
      clientSecret: cfg.clientSecret,
    })
    if (!profile || !profile.emailVerified) return fail('google_failed')

    let user = await prisma.user.findFirst({
      where: { metadata: { path: ['googleSub'], equals: profile.sub } },
    })
    if (!user) {
      const existing = await prisma.user.findUnique({ where: { email: profile.email } })
      if (existing) {
        if (existing.isAdmin) return fail('google_admin')
        const meta = (existing.metadata && typeof existing.metadata === 'object' ? existing.metadata : {}) as Record<string, unknown>
        if (typeof meta.googleSub === 'string' && meta.googleSub !== profile.sub) return fail('google_failed')
        user = await prisma.user.update({
          where: { id: existing.id },
          data: {
            emailVerified: true,
            avatarUrl: existing.avatarUrl || profile.picture || null,
            metadata: { ...meta, googleSub: profile.sub } as object,
          },
        })
      } else {
        user = await createUser(profile.email, crypto.randomBytes(32).toString('hex'), {
          displayName: profile.name || profile.email.split('@')[0],
          avatarUrl: profile.picture || undefined,
          emailVerified: true,
          googleSub: profile.sub,
        })
        await ensurePersonalWorkspace(user.id, user.displayName || profile.email.split('@')[0] || 'My')
        try {
          const { notify } = await import('@/lib/notify')
          await notify({
            toAdmins: true,
            type: 'user.registered',
            title: { en: 'New user registered', ar: 'مستخدم جديد سجّل' },
            body: {
              en: `${user.displayName || user.email} just registered with Google.`,
              ar: `${user.displayName || user.email} سجّل للتو بحساب جوجل.`,
            },
            link: `/admin/users/${user.id}`,
            dedupeKey: `user.registered:${user.id}`,
          })
        } catch (err) {
          console.error('[auth/google] notify failed:', err)
        }
      }
    }

    if (user.status !== 'ACTIVE') return fail('suspended')
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }).catch(() => {})

    const token = await createSession(user.id)
    const dest = user.isAdmin ? '/admin' : getSafeRedirect(saved.redirect, '/profile/builder')
    const res = to(dest)
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      path: '/',
      sameSite: 'lax',
      secure: origin.startsWith('https://'),
      maxAge: Math.floor(SESSION_EXPIRES_IN / 1000),
    })
    return res
  } catch (err) {
    console.error('[auth/google] callback failed:', err)
    return fail('google_failed')
  }
}
