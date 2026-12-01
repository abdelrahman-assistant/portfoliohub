import { requireUser } from '@/lib/guards'
import { redirect } from 'next/navigation'
import { appBase } from '@/lib/mcp/core'
import { AiConnectClient } from './AiConnectClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'AI connect | PortfolioHub' }

export default async function AiConnectPage() {
  const user = await requireUser()
  if (user.isAdmin) redirect('/admin')
  return <AiConnectClient serverUrl={`${appBase()}/mcp`} />
}
