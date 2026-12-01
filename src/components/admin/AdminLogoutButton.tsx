'use client'

import { useState } from 'react'
import { LogOut, Loader2 } from 'lucide-react'
import type { AdminLang } from '@/lib/admin-i18n'

type Variant = 'header' | 'sidebar' | 'sidebar-collapsed' | 'drawer'

const TEXT = {
  ar: { label: 'تسجيل الخروج', busy: 'جارٍ تسجيل الخروج…', failed: 'تعذّر تسجيل الخروج. حاول مرة أخرى.' },
  en: { label: 'Log out', busy: 'Logging out…', failed: 'Could not log out. Try again.' },
} as const

const STYLES: Record<Variant, string> = {
  header:
    'inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs font-semibold text-[var(--color-text-secondary)] hover:border-[var(--color-danger,#dc2626)] hover:text-[var(--color-danger,#dc2626)] hover:bg-[var(--color-danger,#dc2626)]/10',
  sidebar:
    'mx-2 mt-1 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-danger,#dc2626)]/10 hover:text-[var(--color-danger,#dc2626)]',
  'sidebar-collapsed':
    'mx-2 mt-1 flex items-center justify-center rounded-lg p-2 text-[var(--color-text-secondary)] hover:bg-[var(--color-danger,#dc2626)]/10 hover:text-[var(--color-danger,#dc2626)]',
  drawer:
    'flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--color-danger,#dc2626)]/40 bg-[var(--color-danger,#dc2626)]/10 px-3 py-2.5 text-sm font-semibold text-[var(--color-danger,#dc2626)]',
}

/** Ends the session on the server (deletes it and clears the cookie), then replaces the history entry with /login so Back cannot return to the panel. */
export function AdminLogoutButton({ lang, variant }: { lang: AdminLang; variant: Variant }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const t = TEXT[lang === 'ar' ? 'ar' : 'en']

  const logout = async () => {
    if (busy) return
    setBusy(true)
    setError(false)
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
      if (!res.ok) throw new Error('logout failed')
      window.location.replace('/login')
    } catch {
      setBusy(false)
      setError(true)
    }
  }

  const iconOnly = variant === 'sidebar-collapsed'
  const showLabel = !iconOnly && !(variant === 'header')
  return (
    <button
      type="button"
      onClick={logout}
      disabled={busy}
      aria-label={t.label}
      title={error ? t.failed : t.label}
      data-testid="admin-logout"
      className={`cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-wait focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] ${STYLES[variant]}`}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : <LogOut className="h-4 w-4 shrink-0 rtl:-scale-x-100" />}
      {variant === 'header' ? (
        <span className="hidden sm:inline">{busy ? t.busy : t.label}</span>
      ) : showLabel ? (
        <span className="truncate">{busy ? t.busy : t.label}</span>
      ) : null}
      {error && <span role="alert" className="sr-only">{t.failed}</span>}
    </button>
  )
}
