import type { Metadata } from 'next'
import { getAppUrl } from '@/lib/urls'
import { getServerLang } from '@/lib/i18n/server'
import { getPlatformName } from '@/lib/platform'
import { RefundLangSwitch } from './RefundLangSwitch'

export const REFUND_EMAIL = 'abdulrhmanhassanisc@gmail.com'

const CONTENT = {
  ar: {
    title: 'سياسة الاسترجاع',
    back: 'رجوع',
    bullets: [
      'تقدر تطلب استرداد كامل لأول عملية دفع خلال 7 أيام من تاريخ أول اشتراك، لأي سبب.',
      'بعد انتهاء هذه الفترة، أو عند تجديد الاشتراك، لا يمكن استرداد المدفوعات.',
      'يمكنك إلغاء اشتراكك في أي وقت، ويظل حسابك نشطًا حتى نهاية الفترة المدفوعة.',
      `لطلب الاسترداد راسلنا على ${REFUND_EMAIL} وسنعيد المبلغ لنفس وسيلة الدفع.`,
    ],
  },
  en: {
    title: 'Refund Policy',
    back: 'Back',
    bullets: [
      'You can request a full refund of your first payment within 7 days of your first subscription, for any reason.',
      'After this period, or upon subscription renewal, payments are non-refundable.',
      'You can cancel your subscription at any time; your account stays active until the end of the paid period.',
      `To request a refund, contact us at ${REFUND_EMAIL} and we will refund the amount to the original payment method.`,
    ],
  },
} as const

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getServerLang()
  const base = getAppUrl()
  return {
    title: lang === 'ar' ? 'سياسة الاسترجاع | PortfolioHub' : 'Refund Policy | PortfolioHub',
    description:
      lang === 'ar'
        ? 'سياسة استرجاع المدفوعات في PortfolioHub: استرداد كامل لأول عملية دفع خلال 7 أيام من أول اشتراك.'
        : 'PortfolioHub refund policy: a full refund of your first payment within 7 days of your first subscription.',
    alternates: { canonical: `${base}/refund` },
  }
}

/** Renders a policy line, turning the contact email into a mailto link. */
function withEmailLink(text: string) {
  const parts = text.split(REFUND_EMAIL)
  if (parts.length < 2) return text
  return (
    <>
      {parts[0]}
      <a
        href={`mailto:${REFUND_EMAIL}`}
        className="font-semibold text-[var(--color-text-primary)] underline decoration-[var(--color-primary)] decoration-2 underline-offset-2"
      >
        {REFUND_EMAIL}
      </a>
      {parts.slice(1).join(REFUND_EMAIL)}
    </>
  )
}

export default async function RefundPage() {
  const lang = await getServerLang()
  const t = CONTENT[lang]
  const name = await getPlatformName().catch(() => 'PortfolioHub')

  return (
    <main className="min-h-screen bg-[var(--color-page)] text-[var(--color-text-primary)]">
      <div className="mx-auto w-full max-w-2xl px-5 py-12 sm:py-16">
        <div className="mb-6 flex items-center justify-between gap-4">
          <a
            href="/"
            className="text-sm font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            <span aria-hidden>{lang === 'ar' ? '→' : '←'}</span> {t.back} · {name}
          </a>
          <RefundLangSwitch lang={lang} />
        </div>

        <article className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-sm sm:p-8">
          <h1 className="font-display text-2xl font-bold sm:text-3xl">{t.title}</h1>
          <ul className="mt-6 space-y-4">
            {t.bullets.map((line) => (
              <li key={line} className="flex gap-3 text-sm leading-7 sm:text-base">
                <span
                  aria-hidden
                  className="mt-[0.65rem] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-primary)]"
                />
                <span>{withEmailLink(line)}</span>
              </li>
            ))}
          </ul>
        </article>
      </div>
    </main>
  )
}
