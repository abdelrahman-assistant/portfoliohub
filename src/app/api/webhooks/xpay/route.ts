import { prisma } from '@/lib/prisma'
import type { Prisma } from '@prisma/client'
import { getSetting } from '@/lib/settings'
import { getXpaySettings, verifyXpaySignature } from '@/lib/xpay'

// POST /api/webhooks/xpay — XPay event delivery. Signature-verified,
// idempotent on the checkout session id. Fulfills only sessions whose money
// actually arrived (paymentStatus === 'paid'): a completed Fawry reference
// that still needs paying must not activate anything.
export async function POST(req: Request) {
  const raw = await req.text()
  const cfg = await getXpaySettings()
  if (!cfg.webhookSecret) {
    return Response.json({ code: 'NOT_CONFIGURED' }, { status: 503 })
  }
  if (!verifyXpaySignature(raw, req.headers.get('xpay-signature'), cfg.webhookSecret)) {
    return Response.json({ code: 'BAD_SIGNATURE' }, { status: 401 })
  }

  let event: {
    id?: string
    type?: string
    livemode?: boolean
    data?: { object?: Record<string, unknown> }
  }
  try {
    event = JSON.parse(raw)
  } catch {
    return Response.json({ code: 'BAD_JSON' }, { status: 400 })
  }

  if (event.type !== 'checkout.session.completed') {
    return Response.json({ ok: true, ignored: true })
  }
  const session = event.data?.object
  if (!session || session.paymentStatus !== 'paid') {
    return Response.json({ ok: true, ignored: true })
  }
  const metadata = (session.metadata || {}) as Record<string, unknown>
  if (metadata.kind !== 'portfoliohub-subscription' || typeof metadata.userId !== 'string' || typeof metadata.planId !== 'string') {
    return Response.json({ ok: true, ignored: true })
  }
  const sessionId = typeof session.id === 'string' ? session.id : ''
  if (!sessionId) {
    return Response.json({ code: 'BAD_SESSION' }, { status: 400 })
  }

  // Idempotency: XPay retries deliveries; one session activates once.
  const existing = await prisma.payment.findFirst({
    where: { provider: 'xpay', orderId: sessionId },
    select: { id: true },
  })
  if (existing) {
    return Response.json({ ok: true, duplicate: true })
  }

  const plan = await prisma.plan.findUnique({ where: { id: metadata.planId } })
  if (!plan) {
    console.error('[xpay/webhook] unknown plan', metadata.planId)
    return Response.json({ code: 'UNKNOWN_PLAN' }, { status: 400 })
  }
  // Amount guard: never activate a plan for a session that paid a different total.
  if (typeof session.amountTotal === 'number' && session.amountTotal !== plan.priceEgp * 100) {
    console.error('[xpay/webhook] amount mismatch', sessionId, session.amountTotal, plan.priceEgp * 100)
    return Response.json({ code: 'AMOUNT_MISMATCH' }, { status: 400 })
  }

  const userId = metadata.userId
  const now = new Date()
  const day = 24 * 60 * 60 * 1000

  try {
    await prisma.$transaction(async (tx) => {
      // Re-check inside the transaction: a duplicate delivery racing the
      // outer check stops here instead of activating twice.
      const dup = await tx.payment.findFirst({
        where: { provider: 'xpay', orderId: sessionId },
        select: { id: true },
      })
      if (dup) throw { code: 'DUPLICATE' } as unknown as Error

      const durationDays = plan.durationDays && plan.durationDays > 0 ? plan.durationDays : 30
      const graceDaysRaw = await getSetting('subscription.graceDays').catch(() => 7)
      const graceDays = typeof graceDaysRaw === 'number' && graceDaysRaw >= 1 && graceDaysRaw <= 60 ? graceDaysRaw : 7

      // Same renewal rule as manual approval (A4): an ACTIVE period extends
      // from its end date, otherwise the period starts now.
      const current = await tx.subscription.findFirst({
        where: { userId, canceledAt: null },
        orderBy: { expiresAt: 'desc' },
      })
      const currentEnds = current?.expiresAt ? new Date(current.expiresAt).getTime() : 0
      const startsAt = currentEnds > now.getTime() ? new Date(currentEnds) : now
      const endsAt = new Date(startsAt.getTime() + durationDays * day)
      const graceEndsAt = new Date(endsAt.getTime() + graceDays * day)

      const subscription = await tx.subscription.create({
        data: {
          userId,
          planId: plan.id,
          status: 'ACTIVE',
          startedAt: startsAt,
          expiresAt: endsAt,
          gracePeriodEndsAt: graceEndsAt,
          paymentProvider: 'xpay',
          paymentId: typeof session.paymentIntentId === 'string' ? session.paymentIntentId : sessionId,
          amountEgp: plan.priceEgp,
          planSnapshot: (plan.limits ?? {}) as Prisma.InputJsonValue,
          createdBy: 'xpay_webhook',
        },
        select: { id: true },
      })

      await tx.payment.create({
        data: {
          subscriptionId: subscription.id,
          userId,
          provider: 'xpay',
          orderId: sessionId,
          amountEgp: plan.priceEgp,
          currency: 'EGP',
          status: 'confirmed',
          metadata: {
            paymentIntentId: typeof session.paymentIntentId === 'string' ? session.paymentIntentId : null,
            eventId: typeof event.id === 'string' ? event.id : null,
            livemode: event.livemode === true,
            mode: cfg.mode,
          } as Prisma.InputJsonValue,
          completedAt: now,
          confirmedBy: 'xpay_webhook',
          confirmedAt: now,
        },
      })
    })
  } catch (err) {
    if ((err as { code?: string })?.code === 'DUPLICATE') {
      return Response.json({ ok: true, duplicate: true })
    }
    console.error('[xpay/webhook] activation failed:', err)
    // 500 so XPay retries the delivery instead of losing the activation.
    return Response.json({ code: 'ACTIVATION_FAILED' }, { status: 500 })
  }

  try {
    const { notify } = await import('@/lib/notify')
    await notify({
      toUserIds: [userId],
      type: 'subscription.activated',
      title: { en: 'Subscription active', ar: 'تم تفعيل الاشتراك' },
      body: {
        en: `Your card payment was received and your ${plan.name} subscription is now active.`,
        ar: `تم استلام الدفع بالبطاقة وتم تفعيل اشتراك ${plan.name}.`,
      },
      link: '/profile/subscription',
      dedupeKey: `subscription.activated:${sessionId}`,
    })
  } catch (err) {
    console.error('[xpay/webhook] notify failed:', err)
  }

  return Response.json({ ok: true })
}
