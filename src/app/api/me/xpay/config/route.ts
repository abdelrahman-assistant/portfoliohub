import { getCurrentUser } from '@/lib/auth'
import { getXpaySettings } from '@/lib/xpay'

// GET /api/me/xpay/config — whether card checkout is available right now.
// Exposes no keys; the publishable key is not needed for hosted checkout.
export async function GET() {
  const user = await getCurrentUser()
  if (!user) {
    return Response.json({ code: 'UNAUTHORIZED', message: 'Not signed in' }, { status: 401 })
  }
  const s = await getXpaySettings()
  const available = s.enabled && !!s.secretKey
  return Response.json({ ok: true, enabled: available, mode: s.mode })
}
