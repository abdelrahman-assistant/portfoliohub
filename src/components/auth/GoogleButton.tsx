'use client'

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useI18n } from '@/components/I18nProvider'

const ERRORS: Record<string, { en: string; ar: string }> = {
  google_failed: { en: 'Google sign-in did not complete. Please try again.', ar: 'تسجيل الدخول بجوجل لم يكتمل. جرّب مرة تانية.' },
  google_cancelled: { en: 'Google sign-in was cancelled.', ar: 'تم إلغاء تسجيل الدخول بجوجل.' },
  google_unavailable: { en: 'Google sign-in is not available right now.', ar: 'تسجيل الدخول بجوجل غير متاح حاليًا.' },
  google_admin: { en: 'This account must sign in with its password.', ar: 'الحساب ده لازم يدخل بكلمة المرور.' },
  suspended: { en: 'This account is suspended.', ar: 'الحساب ده موقوف.' },
}

// "Continue with Google" for login and register. Renders nothing until the
// owner has enabled Google sign-in and saved the client in admin settings.
export function GoogleButton() {
  const { t, lang } = useI18n()
  const searchParams = useSearchParams()
  const [enabled, setEnabled] = useState(false)

  useEffect(() => {
    let alive = true
    fetch('/api/public/google')
      .then((r) => r.json())
      .then((d) => alive && setEnabled(d?.enabled === true))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  const errCode = searchParams.get('error')
  const err = errCode ? ERRORS[errCode] : undefined
  const redirect = searchParams.get('redirect')
  const href = `/api/auth/google/start${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`

  return (
    <>
      {err && <p className="auth-error" role="alert">{err[lang === 'ar' ? 'ar' : 'en']}</p>}
      {enabled && (
        <>
          <a
            href={href}
            className="auth-google flex w-full min-h-[44px] items-center justify-center gap-2.5 rounded-[10px] border border-[var(--c-line,#d2d2d7)] bg-white px-4 text-[15px] font-semibold text-[#1d1d1f] transition-colors hover:bg-[#f5f5f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--c-accent)]"
          >
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
              <path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3.1-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z" />
              <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
            </svg>
            <span>{t('auth.continueGoogle')}</span>
          </a>
          <div className="my-4 flex items-center gap-3 text-xs text-[var(--c-muted,#6e6e73)]" aria-hidden="true">
            <span className="h-px flex-1 bg-[var(--c-line,#d2d2d7)]" />
            <span>{t('auth.orDivider')}</span>
            <span className="h-px flex-1 bg-[var(--c-line,#d2d2d7)]" />
          </div>
        </>
      )}
    </>
  )
}
