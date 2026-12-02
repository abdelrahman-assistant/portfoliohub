'use client'

import { useEffect, useState } from 'react'
import { CreditCard, Save } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Card } from '@/components/ui/Card'
import { useToast } from '@/components/ui/Toast'

interface XpayStatus {
  enabled: boolean
  mode: 'test' | 'live'
  test: { publishableKey: string; secretSet: boolean; webhookSet: boolean }
  live: { publishableKey: string; secretSet: boolean; webhookSet: boolean }
}

// Owner-facing XPay settings: enter test/live keys, switch mode, toggle the
// gateway. Secret keys are write-only — the API never returns them, so the
// password fields start blank and only send when the owner types a new key.
export function XpaySettingsCard() {
  const { toast } = useToast()
  const [status, setStatus] = useState<XpayStatus | null>(null)
  const [testPk, setTestPk] = useState('')
  const [testSk, setTestSk] = useState('')
  const [livePk, setLivePk] = useState('')
  const [liveSk, setLiveSk] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    try {
      const res = await fetch('/api/admin/xpay')
      const data = await res.json().catch(() => null)
      if (data?.ok) {
        setStatus({ enabled: data.enabled, mode: data.mode, test: data.test, live: data.live })
        setTestPk(data.test.publishableKey || '')
        setLivePk(data.live.publishableKey || '')
      }
    } catch { /* status stays null */ }
  }

  useEffect(() => {
    void load()
  }, [])

  const patch = async (body: Record<string, unknown>, okMessage: string) => {
    setBusy(true)
    try {
      const res = await fetch('/api/admin/xpay', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.ok) {
        toast('error', data?.message || 'فشل حفظ إعدادات الدفع')
        return false
      }
      setStatus({ enabled: data.enabled, mode: data.mode, test: data.test, live: data.live })
      toast('success', okMessage)
      return true
    } catch {
      toast('error', 'خطأ في الشبكة أثناء الحفظ')
      return false
    } finally {
      setBusy(false)
    }
  }

  const saveKeys = async () => {
    const body: Record<string, unknown> = {}
    if (testPk.trim() && testPk.trim() !== status?.test.publishableKey) body.testPublishableKey = testPk.trim()
    if (testSk.trim()) body.testSecretKey = testSk.trim()
    if (livePk.trim() && livePk.trim() !== status?.live.publishableKey) body.livePublishableKey = livePk.trim()
    if (liveSk.trim()) body.liveSecretKey = liveSk.trim()
    if (Object.keys(body).length === 0) {
      toast('info', 'لا توجد تغييرات في المفاتيح')
      return
    }
    const ok = await patch(body, 'تم حفظ مفاتيح XPay')
    if (ok) {
      setTestSk('')
      setLiveSk('')
    }
  }

  if (!status) {
    return (
      <Card className="p-5">
        <p className="text-xs text-[var(--color-text-muted)]">جاري تحميل إعدادات الدفع…</p>
      </Card>
    )
  }

  const active = status.mode === 'test' ? status.test : status.live
  const keysReady = active.publishableKey !== '' && active.secretSet

  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-start gap-3 border-b border-[var(--color-border)] pb-3.5">
        <span className="p-2 rounded-lg bg-[var(--color-primary)]/10 text-[var(--color-primary)] shrink-0">
          <CreditCard className="h-4 w-4" />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">الدفع بالبطاقة (XPay)</h2>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
            بوابة الدفع للاشتراكات. المفاتيح السرية تُحفظ في السيرفر ولا تظهر مرة أخرى بعد الحفظ.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[var(--color-text-secondary)]">تفعيل البوابة</span>
          <button
            type="button"
            role="switch"
            aria-checked={status.enabled}
            aria-label={status.enabled ? 'إيقاف بوابة الدفع' : 'تفعيل بوابة الدفع'}
            disabled={busy}
            onClick={() => void patch({ enabled: !status.enabled }, status.enabled ? 'تم إيقاف البوابة' : 'تم تفعيل البوابة')}
            className={`relative h-7 min-h-[28px] w-12 min-w-[48px] shrink-0 rounded-full transition-colors cursor-pointer ${
              status.enabled ? 'bg-emerald-500' : 'bg-[var(--color-border)]'
            }`}
          >
            <span
              className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
                status.enabled ? 'start-5 rtl:start-auto rtl:end-0.5' : 'start-0.5'
              }`}
            />
          </button>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[var(--color-text-secondary)]">الوضع</span>
          <div className="flex rounded-lg border border-[var(--color-border)] overflow-hidden">
            {(['test', 'live'] as const).map((m) => (
              <button
                key={m}
                type="button"
                disabled={busy || status.mode === m}
                onClick={() => void patch({ mode: m }, m === 'test' ? 'تم التحويل للوضع التجريبي' : 'تم التحويل للوضع الحقيقي')}
                className={`px-3 py-1.5 text-xs font-bold transition-colors ${
                  status.mode === m
                    ? m === 'live'
                      ? 'bg-emerald-500 text-white'
                      : 'bg-amber-500 text-white'
                    : 'bg-transparent text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)]'
                }`}
              >
                {m === 'test' ? 'تجريبي' : 'حقيقي'}
              </button>
            ))}
          </div>
        </div>
        <span
          className={`text-[11px] font-bold rounded-full px-2 py-0.5 ${
            keysReady
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
              : 'bg-[var(--color-warning)]/10 text-[var(--color-warning)]'
          }`}
        >
          {keysReady
            ? active.webhookSet
              ? 'جاهز — الـ webhook متصل'
              : 'جاهز — الـ webhook هيتعمل تلقائيًا عند أول دفع'
            : `مفاتيح الوضع ${status.mode === 'test' ? 'التجريبي' : 'الحقيقي'} غير مكتملة`}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-secondary)]/40 p-4 space-y-3">
          <p className="text-xs font-bold text-[var(--color-text-primary)]">
            مفاتيح الوضع التجريبي {status.test.secretSet && <span className="text-emerald-600 dark:text-emerald-400">(المفتاح السري محفوظ)</span>}
          </p>
          <Input label="المفتاح العام" value={testPk} onChange={(e) => setTestPk(e.target.value)} placeholder="pk_test_..." dir="ltr" />
          <Input
            label="المفتاح السري"
            type="password"
            value={testSk}
            onChange={(e) => setTestSk(e.target.value)}
            placeholder={status.test.secretSet ? '•••••••• (محفوظ — اكتب مفتاحًا جديدًا للتغيير)' : 'sk_test_...'}
            dir="ltr"
            autoComplete="off"
          />
        </div>
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-secondary)]/40 p-4 space-y-3">
          <p className="text-xs font-bold text-[var(--color-text-primary)]">
            مفاتيح الوضع الحقيقي {status.live.secretSet && <span className="text-emerald-600 dark:text-emerald-400">(المفتاح السري محفوظ)</span>}
          </p>
          <Input label="المفتاح العام" value={livePk} onChange={(e) => setLivePk(e.target.value)} placeholder="pk_live_..." dir="ltr" />
          <Input
            label="المفتاح السري"
            type="password"
            value={liveSk}
            onChange={(e) => setLiveSk(e.target.value)}
            placeholder={status.live.secretSet ? '•••••••• (محفوظ — اكتب مفتاحًا جديدًا للتغيير)' : 'sk_live_...'}
            dir="ltr"
            autoComplete="off"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="button" variant="primary" size="sm" loading={busy} onClick={() => void saveKeys()} className="min-h-[44px]">
          <Save className="h-3.5 w-3.5" />
          حفظ المفاتيح
        </Button>
      </div>
    </Card>
  )
}
