'use client'

import { useRouter } from 'next/navigation'
import { useI18n } from '@/components/I18nProvider'

/** Switches the site language on the refund page and re-renders the server text. */
export function RefundLangSwitch({ lang }: { lang: 'ar' | 'en' }) {
  const { setLang } = useI18n()
  const router = useRouter()
  const next = lang === 'ar' ? 'en' : 'ar'

  return (
    <button
      type="button"
      onClick={() => {
        setLang(next)
        router.refresh()
      }}
      className="rounded-full border border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
    >
      {next === 'en' ? 'English' : 'العربية'}
    </button>
  )
}
