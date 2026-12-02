import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'
import { getXpaySettings, ensureXpayWebhook, createXpayCheckoutSession } from '@/lib/xpay'

// POST /api/me/xpay/checkout { planId } — create an XPay hosted checkout
// session for a plan subscription and return its redirect URL.
export async function POST(req: Request) {
  const user = await getCurrentUser()
  if (!user) {
    return Response.json({ code: 'UNAUTHORIZED', message: 'Not signed in' }, { status: 401 })
  }

  const body = await req.json().catch(() => null)
  const planId = typeof body?.planId === 'string' ? body.planId : ''
  const plan = await prisma.plan.findUnique({ where: { id: planId } })
  if (!plan || !plan.isActive || plan.priceEgp < 1) {
    return Response.json({ code: 'VALIDATION_ERROR', message: 'Plan is not available' }, { status: 400 })
  }

  const cfg = await getXpaySettings()
  if (!cfg.enabled || !cfg.secretKey) {
    return Response.json(
      { code: 'XPAY_NOT_CONFIGURED', message: 'Card payment is not available right now' },
      { status: 503 },
    )
  }

  const origin = new URL(req.url).origin

  // The webhook endpoint must exist before any payment can complete, or a
  // paid session would have nothing to activate it. Fail closed.
  const hook = await ensureXpayWebhook(origin)
  if (!hook.ok) {
    console.error('[xpay/checkout] webhook ensure failed:', hook.error)
    return Response.json(
      { code: 'XPAY_WEBHOOK_FAILED', message: 'Payment gateway is not ready, try again later' },
      { status: 502 },
    )
  }

  const planName = typeof plan.name === 'string' ? plan.name : 'Subscription'
  const { ok, status, session } = await createXpayCheckoutSession(cfg.secretKey, {
    mode: 'payment',
    uiMode: 'hosted',
    submitType: 'PAY',
    currency: 'EGP',
    lineItems: [
      {
        priceData: {
          currency: 'EGP',
          unitAmount: plan.priceEgp * 100, // minor units (piasters)
          productData: { name: `PortfolioHub - ${planName}` },
        },
        quantity: 1,
      },
    ],
    externalCustomerId: user.id,
    customerDetails: { email: user.email, name: user.displayName || user.email },
    customerCreation: 'always',
    metadata: { kind: 'portfoliohub-subscription', userId: user.id, planId: plan.id },
    afterCompletion: {
      type: 'redirect',
      redirect: { url: `${origin}/profile/subscription?xpay=success` },
    },
    cancelUrl: `${origin}/profile/subscription?xpay=cancel`,
    locale: 'auto',
    expiresAfterMinutes: 60,
  })

  if (!ok || !session?.url) {
    console.error('[xpay/checkout] session create failed:', status)
    return Response.json(
      { code: 'XPAY_SESSION_FAILED', message: 'Could not start card payment, try again later' },
      { status: 502 },
    )
  }

  return Response.json({ ok: true, url: session.url })
}
