'use client'

import { useState } from 'react'
import { approveMcpConnection } from '@/lib/actions/mcp'

export default function ConsentForm({
  clientName,
  email,
  params,
}: {
  clientName: string
  email: string
  params: { client_id: string; redirect_uri: string; code_challenge: string; code_challenge_method: string; state: string }
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function allow() {
    setBusy(true)
    setError(null)
    try {
      const { redirectUrl } = await approveMcpConnection(params)
      window.location.href = redirectUrl
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not authorize this app')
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
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg" data-testid="mcp-consent">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600/10 text-lg font-bold text-blue-700">
          {clientName.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0">
          <h1 className="text-lg font-bold">Connect {clientName} to Portfolio Hub</h1>
          <p className="text-sm text-gray-600" dir="auto">{email}</p>
        </div>
      </div>

      <div dir="rtl" className="mb-4 text-sm leading-relaxed text-gray-700">
        <p className="mb-2 font-semibold">التطبيق ده هيقدر يشتغل على البورتفوليو بتاعك إنت بس:</p>
        <ul className="space-y-1">
          <li>· يقرأ بياناتك وأقسام البورتفوليو والمشاريع</li>
          <li>· يعدّل ويضيف الأقسام والمشاريع والصور</li>
          <li>· ينشر أو يوقف النشر لو طلبت منه</li>
        </ul>
        <p className="mt-2 text-xs text-gray-500">مش هيشوف أي حساب تاني، وبيلتزم بحدود باقتك. تقدر تفصله في أي وقت من صفحة «ربط الذكاء الاصطناعي».</p>
      </div>
      <div dir="ltr" className="mb-5 border-t pt-3 text-sm leading-relaxed text-gray-700">
        <p className="mb-2 font-semibold">This app will be able to work on your portfolio only:</p>
        <ul className="space-y-1">
          <li>· Read your profile, sections and projects</li>
          <li>· Edit and add sections, projects and images</li>
          <li>· Publish or unpublish when you ask it to</li>
        </ul>
        <p className="mt-2 text-xs text-gray-500">It cannot see any other account and follows your plan limits. Disconnect any time from the AI connect page.</p>
      </div>

      {error && <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={deny} disabled={busy} className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">
          Cancel | إلغاء
        </button>
        <button type="button" onClick={allow} disabled={busy} data-testid="mcp-allow" className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
          {busy ? '...' : 'Allow | السماح'}
        </button>
      </div>
    </div>
  )
}
