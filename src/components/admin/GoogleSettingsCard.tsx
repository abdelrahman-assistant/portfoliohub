'use client'

import { useEffect, useState } from 'react'
import { KeyRound, Save } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Card } from '@/components/ui/Card'
import { useToast } from '@/components/ui/Toast'

interface GoogleStatus {
  enabled: boolean
  clientId: string
  secretSet: boolean
}

// Owner-facing "Continue with Google" settings. The client secret is
// write-only: the API never returns it, so the field starts blank.
export function GoogleSettingsCard() {
  const { toast } = useToast()
  const [status, setStatus] = useState<GoogleStatus | null>(null)
  const [clientId, setClientId] = useState('')
  const [secret, setSecret] = useState('')
  const [busy, setBusy] = useState(false)
  const [origin, setOrigin] = useState('')

  useEffect(() => {
    setOrigin(window.location.origin)
    fetch('/api/admin/google')
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok) {
          setStatus({ enabled: d.enabled, clientId: d.clientId, secretSet: d.secretSet })
          setClientId(d.clientId || '')
        }
      })
      .catch(() => {})
  }, [])

  const patch = async (body: Record<string, unknown>, okMessage: string) => {
    setBusy(true)
    try {
      const res = await fetch('/api/admin/google', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.ok) {
        toast('error', data?.message || 'فشل حفظ إعدادات جوجل')
        return false
      }
      setStatus({ enabled: data.enabled, clientId: data.clientId, secretSet: data.secretSet })
      toast('success', okMessage)
      return true
    } catch {
      toast('error', 'خطأ في الشبكة أثناء الحفظ')
      return false
    } finally {
      setBusy(false)
    }
  }

  const save = async () => {
    const body: Record<string, unknown> = {}
    if (clientId.trim() !== (status?.clientId ?? '')) body.clientId = clientId.trim()
    if (secret.trim()) body.clientSecret = secret.trim()
    if (Object.keys(body).length === 0) {
      toast('info', 'لا توجد تغييرات')
      return
    }
    if (await patch(body, 'تم حفظ إعدادات جوجل')) setSecret('')
  }

  if (!status) {
    return (
      <Card className="p-5">
        <p className="text-xs text-[var(--color-text-muted)]">جاري تحميل إعدادات جوجل…</p>
      </Card>
    )
  }

  const ready = status.clientId !== '' && status.secretSet
  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-start gap-3 border-b border-[var(--color-border)] pb-3.5">
        <span className="p-2 rounded-lg bg-[var(--color-primary)]/10 text-[var(--color-primary)] shrink-0">
          <KeyRound className="h-4 w-4" />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">تسجيل الدخول بجوجل</h2>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
            يظهر زر &quot;المتابعة بحساب جوجل&quot; في صفحتي الدخول والتسجيل. السر يتحفظ في السيرفر ولا يظهر مرة أخرى.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[var(--color-text-secondary)]">تفعيل الزر</span>
          <button
            type="button"
            role="switch"
            aria-checked={status.enabled}
            aria-label={status.enabled ? 'إيقاف تسجيل الدخول بجوجل' : 'تفعيل تسجيل الدخول بجوجل'}
            disabled={busy}
            onClick={() => void patch({ enabled: !status.enabled }, status.enabled ? 'تم الإيقاف' : 'تم التفعيل')}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full px-0.5 transition-colors cursor-pointer ${
              status.enabled ? 'bg-emerald-500' : 'bg-[var(--color-border)]'
            }`}
          >
            <span className={`h-6 w-6 rounded-full bg-white shadow transition-all ${status.enabled ? 'ms-5' : 'ms-0'}`} />
          </button>
        </div>
        <span
          className={`text-[11px] font-bold rounded-full px-2 py-0.5 ${
            ready && status.enabled
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
              : 'bg-[var(--color-warning)]/10 text-[var(--color-warning)]'
          }`}
        >
          {!ready ? 'بيانات الـ client غير مكتملة' : status.enabled ? 'شغال' : 'محفوظ لكن الزر متوقف'}
        </span>
      </div>

      <div className="space-y-3">
        <Input label="Client ID" value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="123-abc.apps.googleusercontent.com" dir="ltr" />
        <Input
          label="Client secret"
          type="password"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          placeholder={status.secretSet ? '•••••••• (محفوظ، اكتب سرًا جديدًا للتغيير)' : 'GOCSPX-...'}
          dir="ltr"
          autoComplete="off"
        />
        <p className="text-[11px] text-[var(--color-text-muted)]">
          Redirect URI المسموح في Google Cloud:{' '}
          <span dir="ltr" className="font-mono">{origin}/api/auth/google/callback</span>
        </p>
      </div>

      <div className="flex justify-end">
        <Button type="button" variant="primary" size="sm" loading={busy} onClick={() => void save()} className="min-h-[44px]">
          <Save className="h-3.5 w-3.5" />
          حفظ
        </Button>
      </div>
    </Card>
  )
}
