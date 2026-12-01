import { redirect } from 'next/navigation'
import { getUser } from '@/lib/guards'
import { oauthClientInfo } from '@/lib/mcp/core'
import ConsentForm from './ConsentForm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Connect an AI app | PortfolioHub' }

type Params = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '')

function Message({ title, body }: { title: string; body: string }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-3 px-6">
      <h1 className="text-xl font-bold">{title}</h1>
      <p className="text-sm text-gray-600">{body}</p>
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

  const user = await getUser()
  if (!user) redirect(`/login?redirect=${encodeURIComponent(`/oauth/authorize?${query.toString()}`)}`)

  if (!clientId || !redirectUri || !challenge || responseType !== 'code') {
    return <Message title="Invalid request | طلب غير صالح" body="The AI app sent an incomplete request. Start the connection again from the app." />
  }
  const client = await oauthClientInfo(clientId)
  if (!client || !client.redirectUris.includes(redirectUri)) {
    return <Message title="Unknown app | تطبيق غير معروف" body="This app is not registered with Portfolio Hub. Remove it from your AI tool and connect again." />
  }
  if (user.isAdmin) {
    return <Message title="Not available | غير متاح" body="Admin accounts cannot connect AI apps. Sign in with a customer account." />
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center px-5 py-10">
      <ConsentForm
        clientName={client.clientName}
        email={user.email ?? ''}
        params={{ client_id: clientId, redirect_uri: redirectUri, code_challenge: challenge, code_challenge_method: method, state }}
      />
    </main>
  )
}
