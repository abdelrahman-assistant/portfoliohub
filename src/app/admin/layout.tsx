import { requireAdmin } from '@/lib/guards'
import { prisma } from '@/lib/prisma'
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell'
import { AdminTranslator } from '@/components/admin/AdminTranslator'
import { getAdminLang } from '@/lib/admin-i18n-server'
import { adminDir } from '@/lib/admin-i18n'

// Admin pages are always per-request: they read the session and live DB
// counts, so they must never be prerendered at build time.
export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Admin | PortfolioHub',
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [user, pendingRequestsCount, pendingPaymentsCount, lang] = await Promise.all([
    requireAdmin(),
    prisma.subscriptionRequest.count({ where: { status: 'PENDING' } }),
    prisma.payment.count({ where: { status: 'PENDING' } }),
    getAdminLang(),
  ])

  return (
    <div dir={adminDir(lang)} lang={lang}>
      <AdminTranslator lang={lang} />
      <AdminLayoutShell
        userEmail={user.email}
        pendingRequestsCount={pendingRequestsCount}
        pendingPaymentsCount={pendingPaymentsCount}
        lang={lang}
      >
        {children}
      </AdminLayoutShell>
    </div>
  )
}
