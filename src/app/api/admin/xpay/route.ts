import { requireAdminApi } from '@/lib/admin-guard'
import { audit } from '@/lib/audit'
import { getXpayAdminStatus, setXpayValue, clearXpayWebhook, type XpayMode } from '@/lib/xpay'

// GET /api/admin/xpay — masked gateway status. Secret keys are never returned.
export async function GET() {
  const gate = await requireAdminApi()
  if (!gate.ok) return gate.response
  const status = await getXpayAdminStatus()
  return Response.json({ ok: true, ...status })
}

// PATCH /api/admin/xpay — owner-editable payment settings:
// { enabled?, mode?, testPublishableKey?, testSecretKey?, livePublishableKey?, liveSecretKey? }
// Empty string clears a key. Saving a new secret key resets that mode's webhook
// credentials so the endpoint is re-created with the new account.
export async function PATCH(req: Request) {
  const gate = await requireAdminApi(req)
  if (!gate.ok) return gate.response

  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return Response.json({ code: 'VALIDATION_ERROR', message: 'Invalid body' }, { status: 400 })
  }

  const updates: Array<[string, unknown]> = []
  let resetWebhookMode: XpayMode | null = null

  if (body.enabled !== undefined) {
    if (typeof body.enabled !== 'boolean') {
      return Response.json({ code: 'VALIDATION_ERROR', message: 'enabled must be boolean' }, { status: 422 })
    }
    updates.push(['xpay.enabled', body.enabled])
  }
  if (body.mode !== undefined) {
    if (body.mode !== 'test' && body.mode !== 'live') {
      return Response.json({ code: 'VALIDATION_ERROR', message: 'mode must be test or live' }, { status: 422 })
    }
    updates.push(['xpay.mode', body.mode])
  }

  const keyFields: Array<{ field: string; setting: string; prefix: string; mode: XpayMode; isSecret: boolean }> = [
    { field: 'testPublishableKey', setting: 'xpay.testPublishableKey', prefix: 'pk_test_', mode: 'test', isSecret: false },
    { field: 'testSecretKey', setting: 'xpay.testSecretKey', prefix: 'sk_test_', mode: 'test', isSecret: true },
    { field: 'livePublishableKey', setting: 'xpay.livePublishableKey', prefix: 'pk_live_', mode: 'live', isSecret: false },
    { field: 'liveSecretKey', setting: 'xpay.liveSecretKey', prefix: 'sk_live_', mode: 'live', isSecret: true },
  ]
  for (const kf of keyFields) {
    const raw = body[kf.field]
    if (raw === undefined) continue
    if (typeof raw !== 'string') {
      return Response.json({ code: 'VALIDATION_ERROR', message: `${kf.field} must be a string` }, { status: 422 })
    }
    const value = raw.trim()
    if (value === '') {
      updates.push([kf.setting, ''])
      if (kf.isSecret) resetWebhookMode = kf.mode
      continue
    }
    if (!value.startsWith(kf.prefix)) {
      return Response.json(
        { code: 'VALIDATION_ERROR', message: `${kf.field} must start with ${kf.prefix}` },
        { status: 422 },
      )
    }
    updates.push([kf.setting, value])
    if (kf.isSecret) resetWebhookMode = kf.mode
  }

  if (updates.length === 0) {
    return Response.json({ code: 'VALIDATION_ERROR', message: 'Nothing to update' }, { status: 400 })
  }

  for (const [key, value] of updates) {
    await setXpayValue(key, value)
  }
  if (resetWebhookMode) {
    await clearXpayWebhook(resetWebhookMode)
  }
  await audit({ actorId: gate.adminId, action: 'settings.update', targetType: 'setting', targetId: 'xpay' })

  const status = await getXpayAdminStatus()
  return Response.json({ ok: true, ...status })
}
