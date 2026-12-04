import { redirect } from 'next/navigation'
import { AlertCircle } from 'lucide-react'
import { getUser } from '@/lib/guards'
import { oauthClientInfo } from '@/lib/mcp/core'
import { getServerLang } from '@/lib/i18n/server'
import type { Lang } from '@/lib/i18n/dictionary'
import ConsentForm from './ConsentForm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Connect an AI app | PortfolioHub' }

type Params = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '')

const SHELL_COPY = {
  ar: {
    invalid: { title: 'طلب غير صالح', body: 'التطبيق بعت طلب ناقص. ابدأ الربط تاني من التطبيق نفسه.' },
    unknown: { title: 'تطبيق غير معروف', body: 'التطبيق ده مش مسجل في Portfolio Hub. امسحه من أداة الذكاء الاصطناعي وحاول تربط تاني.' },
    admin: { title: 'غير متاح للحسابات الإدارية', body: 'حسابات الأدمن مش بتقدر تربط تطبيقات ذكاء اصطناعي. سجّل دخول بحساب عميل.' },
    back: 'رجوع للموقع',
  },
  en: {
    invalid: { title: 'Invalid request', body: 'The AI app sent an incomplete request. Start the connection again from the app.' },
    unknown: { title: 'Unknown app', body: 'This app is not registered with Portfolio Hub. Remove it from your AI tool and connect again.' },
    admin: { title: 'Not available', body: 'Admin accounts cannot connect AI apps. Sign in with a customer account.' },
    back: 'Back to site',
  },
} as const

function Shell({ lang, title, body }: { lang: Lang; title: string; body: string }) {
  const t = SHELL_COPY[lang]
  return (
    <main
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="flex min-h-screen flex-col items-center justify-center bg-[var(--color-page)] px-4 py-10"
    >
      <div className="ph-rise w-full max-w-[440px]">
        <div className="mb-5 flex items-center gap-2.5">
          <img src="/logo-96.webp" alt="" width={26} height={26} className="h-[26px] w-[26px] rounded-[7px]" />
          <span className="font-display text-[15px] font-semibold tracking-tight text-[var(--color-text-primary)]">
            Portfolio Hub
          </span>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-card)] p-6 shadow-[var(--shadow-md)] sm:p-7">
          <div className="flex items-start gap-3">
            <span className="mt-px grid h-8 w-8 shrink-0 place-items-center rounded-[var(--radius-md)] bg-[var(--color-danger)]/[0.08] text-[var(--color-danger)]">
              <AlertCircle size={16} strokeWidth={1.9} aria-hidden />
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-[16px] font-semibold leading-snug tracking-tight text-[var(--color-text-primary)]">
                {title}
              </h1>
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--color-text-secondary)]">{body}</p>
            </div>
          </div>
          <a
            href="/"
            className="mt-5 inline-flex h-10 items-center rounded-[var(--radius-md)] border border-[var(--color-border)] px-4 text-[13px] font-medium text-[var(--color-text-primary)] transition-colors duration-150 hover:bg-[var(--color-surface-hover)]"
          >
            {t.back}
          </a>
        </div>
      </div>
    </main>
  )
}

export default async function AuthorizePage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams
  const clientId = one(params.client_id)
  const redirectUri = one(params.redirect_uri)
  const challenge = one(params.code_challenge)
  const method = one(params.code_challenge_method) || 'S256'
  const state = one(params.state)
  const responseType = one(params.response_type) || 'code'

  const query = new URLSearchParams()
  if (clientId) query.set('client_id', clientId)
  if (redirectUri) query.set('redirect_uri', redirectUri)
  if (challenge) query.set('code_challenge', challenge)
  query.set('code_challenge_method', method)
  if (state) query.set('state', state)
  query.set('response_type', responseType)

  const lang = await getServerLang()
  const user = await getUser()
  if (!user) redirect(`/login?redirect=${encodeURIComponent(`/oauth/authorize?${query.toString()}`)}`)

  if (!clientId || !redirectUri || !challenge || responseType !== 'code') {
    return <Shell lang={lang} title={SHELL_COPY[lang].invalid.title} body={SHELL_COPY[lang].invalid.body} />
  }
  const client = await oauthClientInfo(clientId)
  if (!client || !client.redirectUris.includes(redirectUri)) {
    return <Shell lang={lang} title={SHELL_COPY[lang].unknown.title} body={SHELL_COPY[lang].unknown.body} />
  }
  if (user.isAdmin) {
    return <Shell lang={lang} title={SHELL_COPY[lang].admin.title} body={SHELL_COPY[lang].admin.body} />
  }

  return (
    <main
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="flex min-h-screen flex-col items-center justify-center bg-[var(--color-page)] px-4 py-10"
    >
      <div className="w-full max-w-[440px]">
        <ConsentForm
          clientName={client.clientName}
          email={user.email ?? ''}
          initialLang={lang}
          params={{ client_id: clientId, redirect_uri: redirectUri, code_challenge: challenge, code_challenge_method: method, state }}
        />
      </div>
    </main>
  )
}
