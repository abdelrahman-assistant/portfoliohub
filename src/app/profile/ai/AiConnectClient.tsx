'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { getConnectedApps, revokeConnectedApp, createPersonalToken } from '@/lib/actions/mcp'

type Apps = Awaited<ReturnType<typeof getConnectedApps>>

function setupPrompt(url: string) {
  return [
    'Help me connect Portfolio Hub to this AI app, then build my portfolio. Go one step at a time.',
    '',
    `Server: Portfolio Hub MCP`,
    `URL: ${url}`,
    'Transport: Streamable HTTP (remote server, nothing to install).',
    'Sign-in: OAuth. Register the client automatically (no client ID or secret needed). A Portfolio Hub sign-in page opens and I approve it.',
    '',
    'When connected, call get_portfolio_guide first, then get_portfolio. Ask me for my details (name, bio, experience, projects, links) and build my portfolio section by section. Show me what you will change before saving. Only publish when I say so.',
  ].join('\n')
}

export function AiConnectClient({ serverUrl }: { serverUrl: string }) {
  const [data, setData] = useState<Apps | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [newToken, setNewToken] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    getConnectedApps()
      .then((apps) => setData(apps))
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load'))
  }, [])
  useEffect(() => {
    load()
  }, [load])

  async function copy(text: string, key: string) {
    await navigator.clipboard.writeText(text)
    setCopied(key)
    setTimeout(() => setCopied(null), 1500)
  }

  return (
    <main className="mx-auto max-w-2xl px-5 py-10" data-testid="ai-connect">
      <Link href="/profile/builder" className="text-sm text-blue-700 hover:underline">← Builder | المنشئ</Link>
      <h1 className="mt-3 text-2xl font-bold">Build with your own AI | ابني بالذكاء الاصطناعي بتاعك</h1>
      <p dir="rtl" className="mt-2 text-sm text-gray-700">
        اربط حسابك في Portfolio Hub بـ Claude أو ChatGPT بتاعك، وخلّيه يبني ويعدّل البورتفوليو بدالك. الذكاء الاصطناعي بيشتغل على حسابك إنت بس وعلى حسابك الشخصي في Claude/ChatGPT.
      </p>
      <p className="mt-1 text-sm text-gray-600">Connect your account to your own Claude or ChatGPT and let it build and edit your portfolio. It only ever sees your own account.</p>

      <section className="mt-6 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="font-semibold">1. Server URL | عنوان السيرفر</h2>
        <div className="mt-2 flex items-center gap-2">
          <code className="flex-1 overflow-x-auto rounded bg-gray-100 px-3 py-2 text-sm" data-testid="mcp-url">{serverUrl}</code>
          <button onClick={() => copy(serverUrl, 'url')} className="rounded-lg border px-3 py-2 text-sm">{copied === 'url' ? 'Copied' : 'Copy'}</button>
        </div>
        <ul className="mt-3 space-y-1 text-sm text-gray-700">
          <li><b>Claude:</b> Settings → Connectors → Add custom connector → paste the URL → sign in.</li>
          <li><b>ChatGPT:</b> Settings → Connectors (developer mode) → add a custom MCP server → paste the URL → OAuth.</li>
        </ul>
      </section>

      <section className="mt-4 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="font-semibold">2. Setup prompt | رسالة جاهزة</h2>
        <p className="mt-1 text-sm text-gray-600">Paste this into the AI chat if it asks how to connect.</p>
        <button onClick={() => copy(setupPrompt(serverUrl), 'prompt')} className="mt-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">{copied === 'prompt' ? 'Copied' : 'Copy prompt | انسخ'}</button>
      </section>

      <section className="mt-4 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="font-semibold">Connected apps | التطبيقات المتصلة</h2>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        {!data && !error && <p className="mt-2 text-sm text-gray-500">...</p>}
        {data && data.apps.length === 0 && <p className="mt-2 text-sm text-gray-500" data-testid="no-apps">No connected apps yet.</p>}
        <ul className="mt-2 divide-y">
          {data?.apps.map((a) => (
            <li key={a.key} className="flex items-center justify-between py-2 text-sm" data-testid="app-row">
              <span>
                <b>{a.name}</b> <span className="text-gray-500">{a.kind === 'token' ? '(personal token)' : ''}</span>
                <br />
                <span className="text-xs text-gray-500">{a.lastUsedAt ? `Last used ${new Date(a.lastUsedAt).toLocaleString()}` : 'Not used yet'}</span>
              </span>
              <button
                disabled={busy}
                onClick={async () => {
                  setBusy(true)
                  try {
                    await revokeConnectedApp(a.tokenId ? { tokenId: a.tokenId } : { clientIds: a.clientIds })
                    await load()
                  } finally {
                    setBusy(false)
                  }
                }}
                className="rounded-lg border border-red-300 px-3 py-1.5 text-red-700 hover:bg-red-50"
              >
                Disconnect
              </button>
            </li>
          ))}
        </ul>
        {data && data.recentCalls.length > 0 && (
          <details className="mt-3 text-xs text-gray-600">
            <summary className="cursor-pointer">Recent AI activity | آخر نشاط</summary>
            <ul className="mt-1 space-y-0.5">
              {data.recentCalls.map((c) => (
                <li key={c.id}>{new Date(c.createdAt).toLocaleString()} · {c.clientName ?? 'app'} · {c.tool} · {c.ok ? 'ok' : 'failed'}</li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="mt-4 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="font-semibold">Personal token (advanced) | توكن شخصي</h2>
        <p className="mt-1 text-sm text-gray-600">Only for AI tools that cannot sign in with OAuth. Send it as <code>Authorization: Bearer &lt;token&gt;</code>. Shown once.</p>
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            setError(null)
            try {
              const t = await createPersonalToken('Personal token')
              setNewToken(t.token)
              await load()
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Failed')
            } finally {
              setBusy(false)
            }
          }}
          className="mt-2 rounded-lg border px-4 py-2 text-sm"
        >
          Create token
        </button>
        {newToken && <code className="mt-2 block break-all rounded bg-yellow-50 p-2 text-xs" data-testid="new-token">{newToken}</code>}
      </section>
    </main>
  )
}
