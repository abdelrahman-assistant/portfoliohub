import { requireAdminApi } from '@/lib/admin-guard'
import { audit } from '@/lib/audit'
import { getGoogleAdminStatus, setGoogleValue, GOOGLE_KEYS } from '@/lib/google-auth'

// GET /api/admin/google — masked status. The client secret is never returned.
export async function GET() {
  const gate = await requireAdminApi()
  if (!gate.ok) return gate.response
  return Response.json({ ok: true, ...(await getGoogleAdminStatus()) })
}

// PATCH /api/admin/google — { enabled?, clientId?, clientSecret? } (empty string clears).
export async function PATCH(req: Request) {
  const gate = await requireAdminApi(req)
  if (!gate.ok) return gate.response
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return Response.json({ code: 'VALIDATION_ERROR', message: 'Invalid body' }, { status: 400 })
  }
  const updates: Array<[string, unknown]> = []
  if (body.enabled !== undefined) {
    if (typeof body.enabled !== 'boolean') {
      return Response.json({ code: 'VALIDATION_ERROR', message: 'enabled must be boolean' }, { status: 422 })
    }
    updates.push([GOOGLE_KEYS.enabled, body.enabled])
  }
  if (body.clientId !== undefined) {
    const v = typeof body.clientId === 'string' ? body.clientId.trim() : null
    if (v === null || (v !== '' && !/^[0-9]+-[A-Za-z0-9_]+\.apps\.googleusercontent\.com$/.test(v))) {
      return Response.json({ code: 'VALIDATION_ERROR', message: 'clientId must look like 123-abc.apps.googleusercontent.com' }, { status: 422 })
    }
    updates.push([GOOGLE_KEYS.clientId, v])
  }
  if (body.clientSecret !== undefined) {
    const v = typeof body.clientSecret === 'string' ? body.clientSecret.trim() : null
    if (v === null || (v !== '' && !v.startsWith('GOCSPX-'))) {
      return Response.json({ code: 'VALIDATION_ERROR', message: 'clientSecret must start with GOCSPX-' }, { status: 422 })
    }
    updates.push([GOOGLE_KEYS.clientSecret, v])
  }
  if (updates.length === 0) {
    return Response.json({ code: 'VALIDATION_ERROR', message: 'Nothing to update' }, { status: 400 })
  }
  for (const [k, v] of updates) await setGoogleValue(k, v)
  await audit({ actorId: gate.adminId, action: 'settings.update', targetType: 'setting', targetId: 'google' })
  return Response.json({ ok: true, ...(await getGoogleAdminStatus()) })
}
