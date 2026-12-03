import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'
import { getSubscriptionState } from '@/lib/subscriptions'
import { getPlatformWhatsapp, buildWhatsappUrl, buildSubscriptionRequestMessage } from '@/lib/whatsapp'

// GET /api/me/subscription — state, remaining days, current period,
// pending request (if any).
export async function GET() {
  const user = await getCurrentUser()
  if (!user) {
    return Response.json({ code: 'UNAUTHORIZED', message: 'Not signed in' }, { status: 401 })
  }

  const state = await getSubscriptionState(user.id)
  const [current, pending] = await Promise.all([
    state.subscriptionId
      ? prisma.subscription.findUnique({
          where: { id: state.subscriptionId },
          select: {
            id: true,
            status: true,
            startedAt: true,
            expiresAt: true,
            gracePeriodEndsAt: true,
            canceledAt: true,
            plan: { select: { id: true, name: true, priceEgp: true } },
          },
        })
      : null,
    prisma.subscriptionRequest.findFirst({
      where: { userId: user.id, status: 'PENDING' },
      select: { id: true, code: true, status: true, createdAt: true, plan: { select: { id: true, name: true } } },
    }),
  ])

  // A pending request always carries its WhatsApp link: the user may come
  // back to this page later, and the manual payment happens over WhatsApp.
  let whatsappUrl: string | null = null
  if (pending) {
    const number = await getPlatformWhatsapp()
    whatsappUrl = buildWhatsappUrl(
      number,
      buildSubscriptionRequestMessage({
        displayName: user.displayName || user.email,
        phone: user.phone || '',
        planName: pending.plan?.name || '',
        code: pending.code,
      }),
    )
  }

  return Response.json({ ok: true, state: state.state, daysRemaining: state.daysRemaining, current, pending, whatsappUrl })
}
