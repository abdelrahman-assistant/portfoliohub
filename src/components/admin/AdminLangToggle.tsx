'use client'

import { Languages } from 'lucide-react'
import { ADMIN_LANG_COOKIE, type AdminLang } from '@/lib/admin-i18n'

/** Arabic / English switch. Stores the choice in a cookie and reloads so the whole panel re-renders in that language. */
export function AdminLangToggle({ lang }: { lang: AdminLang }) {
  const setLang = (next: AdminLang) => {
    if (next === lang) return
    document.cookie = `${ADMIN_LANG_COOKIE}=${next};path=/;max-age=31536000;samesite=lax`
    window.location.reload()
  }
  return (
    <div
      className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5"
      role="group"
      aria-label={lang === 'ar' ? 'اللغة' : 'Language'}
      dir="ltr"
    >
      <Languages className="mx-1 h-3.5 w-3.5 text-[var(--color-text-muted)]" aria-hidden="true" />
      {(['ar', 'en'] as const).map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => setLang(code)}
          aria-pressed={code === lang}
          className={`min-h-[28px] rounded-md px-2 text-[11px] font-semibold transition-colors cursor-pointer ${
            code === lang
              ? 'bg-[var(--color-primary)] text-[var(--on-primary)]'
              : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)]'
          }`}
        >
          {code === 'ar' ? 'العربية' : 'English'}
        </button>
      ))}
    </div>
  )
}
