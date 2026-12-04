'use client'

import { useState } from 'react'
import { Eye, PencilLine, Globe2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { approveMcpConnection } from '@/lib/actions/mcp'

type Lang = 'ar' | 'en'

const COPY = {
  ar: {
    permsTitle: 'هيشتغل على البورتفوليو بتاعك إنت بس',
    perms: [
      { icon: Eye, title: 'يقرأ البورتفوليو والمشاريع', desc: 'بياناتك وأقسامك ومشاريعك' },
      { icon: PencilLine, title: 'يضيف ويعدّل الأقسام والصور', desc: 'التعديلات بتتحفظ في حسابك' },
      { icon: Globe2, title: 'ينشر أو يوقف النشر لما تطلب', desc: 'بيغيّر ظهور صفحتك فقط' },
    ],
    trust: 'مش بيشوف أي حساب تاني، وبيلتزم بحدود باقتك. تقدر تفصله في أي وقت من صفحة ربط الذكاء الاصطناعي.',
    allow: 'السماح',
    cancel: 'إلغاء',
    busy: 'جارٍ الربط…',
    failed: 'مش قادرين نكمل الربط. جرّب تاني.',
  },
  en: {
    permsTitle: 'Works on your portfolio only',
    perms: [
      { icon: Eye, title: 'Reads your portfolio and projects', desc: 'Your profile, sections and projects' },
      { icon: PencilLine, title: 'Adds and edits sections and images', desc: 'Changes are saved to your account' },
      { icon: Globe2, title: 'Publishes or unpublishes when you ask', desc: 'Only changes whether your page is live' },
    ],
    trust: 'It cannot see any other account and follows your plan limits. You can disconnect it any time from the AI connect page.',
    allow: 'Allow',
    cancel: 'Cancel',
    busy: 'Connecting…',
    failed: 'We could not finish connecting. Please try again.',
  },
} as const

export default function ConsentForm({
  clientName,
  email,
  params,
  initialLang = 'ar',
}: {
  clientName: string
  email: string
  params: { client_id: string; redirect_uri: string; code_challenge: string; code_challenge_method: string; state: string }
  initialLang?: Lang
}) {
  const [lang, setLang] = useState<Lang>(initialLang)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const t = COPY[lang]
  const dir = lang === 'ar' ? 'rtl' : 'ltr'

  async function allow() {
    setBusy(true)
    setError(null)
    try {
      const { redirectUrl } = await approveMcpConnection(params)
      window.location.href = redirectUrl
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t.failed)
      setBusy(false)
    }
  }

  function deny() {
    const url = new URL(params.redirect_uri)
    url.searchParams.set('error', 'access_denied')
    if (params.state) url.searchParams.set('state', params.state)
    window.location.href = url.toString()
  }

  return (
    <div dir={dir} data-testid="mcp-consent" className="ph-rise w-full">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <img src="/logo-96.webp" alt="" width={26} height={26} className="h-[26px] w-[26px] rounded-[7px]" />
          <span className="font-display text-[15px] font-semibold tracking-tight text-[var(--color-text-primary)]">
            Portfolio Hub
          </span>
        </div>
        <div
          role="group"
          aria-label="Language"
          className="flex items-center gap-0.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5"
        >
          {(['ar', 'en'] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              aria-pressed={lang === code}
              className={`grid h-6 min-w-[30px] place-items-center rounded-full px-2 font-semibold leading-none transition-colors duration-150 ${
                lang === code
                  ? 'bg-[var(--color-surface-secondary)] text-[var(--color-text-primary)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]'
              }`}
            >
              {/* The Arabic glyph has a much smaller x-height than latin caps at the same
                  font-size, so it is nudged up to match the optical size of "EN". */}
              {code === 'ar' ? (
                <span className="text-[13.5px] leading-none">ع</span>
              ) : (
                <span className="text-[11px] leading-none">EN</span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-card)] p-6 shadow-[var(--shadow-md)] sm:p-7">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-[18px] font-semibold leading-snug tracking-tight text-[var(--color-text-primary)]">
              {lang === 'ar' ? `ربط ${clientName} بـ Portfolio Hub` : `Connect ${clientName} to Portfolio Hub`}
            </h1>
            <p
              dir="ltr"
              className={`mt-1 truncate text-[12.5px] text-[var(--color-text-secondary)] ${lang === 'ar' ? 'text-right' : 'text-left'}`}
            >
              {email}
            </p>
          </div>
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-lg)] bg-[var(--color-surface-secondary)] text-[15px] font-semibold text-[var(--color-text-primary)]">
            {clientName.slice(0, 1).toUpperCase()}
          </div>
        </div>

        <div className="my-5 h-px bg-[var(--color-border)]" />

        <p className="text-[12.5px] font-semibold text-[var(--color-text-primary)]">{t.permsTitle}</p>
        <ul className="mt-3.5 space-y-3.5">
          {t.perms.map((p) => {
            const Icon = p.icon
            return (
              <li key={p.title} className="flex items-start gap-3">
                <span className="mt-px grid h-8 w-8 shrink-0 place-items-center rounded-[var(--radius-md)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)]">
                  <Icon size={15} strokeWidth={1.9} aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-medium leading-snug text-[var(--color-text-primary)]">{p.title}</p>
                  <p className="mt-0.5 text-[12px] leading-snug text-[var(--color-text-secondary)]">{p.desc}</p>
                </div>
              </li>
            )
          })}
        </ul>

        <p className="mt-5 text-[11.5px] leading-relaxed text-[var(--color-text-muted)]">{t.trust}</p>

        {error && (
          <p className="mt-4 rounded-[var(--radius-md)] border border-[var(--color-danger)]/25 bg-[var(--color-danger)]/[0.07] px-3 py-2 text-[12.5px] leading-relaxed text-[var(--color-danger)]">
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button
            type="button"
            onClick={allow}
            disabled={busy}
            loading={busy}
            data-testid="mcp-allow"
            className="h-11 w-full sm:w-auto sm:min-w-[132px]"
          >
            {busy ? t.busy : t.allow}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={deny}
            disabled={busy}
            className="h-11 w-full sm:w-auto"
          >
            {t.cancel}
          </Button>
        </div>
      </div>

    </div>
  )
}
