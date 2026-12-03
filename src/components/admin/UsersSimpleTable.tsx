'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, Inbox, Download, Ban, CheckCircle2, Trash2, X } from 'lucide-react'
import { StatusBadge } from './StatusBadge'
import { UserDetailsDrawer } from './UserDetailsDrawer'
import { EmptyState } from '@/components/ui/EmptyState'
import type { PageMeta } from '@/lib/pagination'

export interface SimpleUserRow {
  id: string
  displayName: string | null
  email: string
  badgeStatus: string
  badgeLabel: string
  expiresAt: string | null
}

interface UsersSimpleTableProps {
  rows: SimpleUserRow[]
  meta: PageMeta
  basePath: string
  params: Record<string, string>
  hasFilters: boolean
}

// Simple users table: name, email, status badge, expiry, details drawer —
// plus the admin bulk tools (select all, suspend / unsuspend / delete) and a
// CSV export of the current page.
export function UsersSimpleTable({ rows, meta, basePath, params, hasFilters }: UsersSimpleTableProps) {
  const router = useRouter()
  const [drawerUserId, setDrawerUserId] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [pendingBulk, setPendingBulk] = useState<'suspend' | 'unsuspend' | 'delete' | null>(null)

  const bulkLabel = (action: 'suspend' | 'unsuspend' | 'delete') =>
    action === 'suspend' ? 'إيقاف' : action === 'unsuspend' ? 'إعادة تفعيل' : 'حذف نهائي'

  const pageHref = (page: number) => {
    const search = new URLSearchParams({ ...params, page: String(page), pageSize: String(meta.pageSize) })
    return `${basePath}?${search.toString()}`
  }

  const allSelected = rows.length > 0 && selected.size === rows.length
  const someSelected = selected.size > 0 && !allSelected
  const selectedRows = useMemo(() => rows.filter((r) => selected.has(r.id)), [rows, selected])

  const toggleOne = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAll = () => {
    setSelected((prev) => (prev.size === rows.length ? new Set() : new Set(rows.map((r) => r.id))))
  }

  const exportCsv = () => {
    const target = selectedRows.length > 0 ? selectedRows : rows
    const esc = (v: string) => `"${(v ?? '').replace(/"/g, '""')}"`
    const lines = [
      ['Name', 'Email', 'Status', 'Expires'].map(esc).join(','),
      ...target.map((u) => [u.displayName || '', u.email, u.badgeLabel || u.badgeStatus, u.expiresAt || ''].map(esc).join(',')),
    ]
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `portfoliohub-users-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  const bulk = async (action: 'suspend' | 'unsuspend' | 'delete') => {
    if (selected.size === 0 || busy) return
    const label = bulkLabel(action)
    setPendingBulk(null)

    setBusy(true)
    setNotice(null)
    const ids = [...selected]
    let ok = 0
    const failures: string[] = []

    for (const id of ids) {
      try {
        const res =
          action === 'delete'
            ? await fetch(`/api/admin/users/${id}`, { method: 'DELETE' })
            : await fetch(`/api/admin/users/${id}/${action}`, { method: 'POST' })
        if (res.ok) ok++
        else {
          const body = await res.json().catch(() => ({}))
          failures.push(`${id.slice(0, 8)}: ${body?.message || res.status}`)
        }
      } catch (err) {
        failures.push(`${id.slice(0, 8)}: ${String(err).slice(0, 60)}`)
      }
    }

    setBusy(false)
    setSelected(new Set())
    setNotice(
      failures.length === 0
        ? `تم تنفيذ "${label}" على ${ok} مستخدم.`
        : `تم على ${ok}، وفشل على ${failures.length}: ${failures.slice(0, 3).join(' · ')}`,
    )
    router.refresh()
  }

  return (
    <div className="space-y-4">
      {rows.length === 0 ? (
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] py-8">
          <EmptyState
            icon={Inbox}
            title="لا يوجد مستخدمون"
            description={hasFilters ? 'لا يوجد مستخدمون يطابقون البحث الحالي.' : 'لا يوجد مستخدمون مسجلون بعد.'}
            actionLabel={hasFilters ? 'مسح الفلاتر' : 'تحديث'}
            onAction={() => (hasFilters ? router.push(basePath) : router.refresh())}
          />
        </div>
      ) : (
        <>
          {/* Bulk toolbar + CSV export */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-secondary)] transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              {selected.size > 0 ? `تصدير المحدد (${selected.size})` : 'تصدير CSV'}
            </button>

            {selected.size > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)]/60 px-3 py-1.5">
                <span className="text-xs font-semibold text-[var(--color-text-primary)]">
                  محدد: {selected.size}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPendingBulk('suspend')}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-semibold hover:bg-[var(--color-surface-secondary)] disabled:opacity-50 cursor-pointer"
                >
                  <Ban className="h-3.5 w-3.5" /> إيقاف
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPendingBulk('unsuspend')}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-semibold hover:bg-[var(--color-surface-secondary)] disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> إعادة تفعيل
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPendingBulk('delete')}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" /> حذف
                </button>
                <button
                  type="button"
                  onClick={() => setSelected(new Set())}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" /> إلغاء التحديد
                </button>
              </div>
            )}

            {notice && (
              <span className="text-xs font-medium text-[var(--color-text-secondary)]">{notice}</span>
            )}
          </div>

          <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xs">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-secondary)]/70">
                  <th scope="col" className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label="تحديد كل المستخدمين في الصفحة"
                      checked={allSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = someSelected
                      }}
                      onChange={toggleAll}
                      className="h-4 w-4 cursor-pointer accent-[var(--color-primary)]"
                    />
                  </th>
                  <th scope="col" className="px-4 py-3 text-start text-xs font-semibold text-[var(--color-text-secondary)]">
                    الاسم
                  </th>
                  <th scope="col" className="px-4 py-3 text-start text-xs font-semibold text-[var(--color-text-secondary)]">
                    الإيميل
                  </th>
                  <th scope="col" className="px-4 py-3 text-start text-xs font-semibold text-[var(--color-text-secondary)]">
                    الحالة
                  </th>
                  <th scope="col" className="px-4 py-3 text-start text-xs font-semibold text-[var(--color-text-secondary)]">
                    تاريخ الانتهاء
                  </th>
                  <th scope="col" className="px-4 py-3 text-end rtl:text-start text-xs font-semibold text-[var(--color-text-secondary)]">
                    إجراء
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {rows.map((u) => (
                  <tr
                    key={u.id}
                    className={`hover:bg-[var(--color-surface-secondary)]/50 transition-colors ${
                      selected.has(u.id) ? 'bg-[var(--color-surface-secondary)]/40' : ''
                    }`}
                  >
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label={`تحديد ${u.email}`}
                        checked={selected.has(u.id)}
                        onChange={() => toggleOne(u.id)}
                        className="h-4 w-4 cursor-pointer accent-[var(--color-primary)]"
                      />
                    </td>
                    <td className="px-4 py-3 font-medium text-[var(--color-text-primary)]">
                      {u.displayName || '—'}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-text-secondary)]" dir="ltr">
                      <span className="block text-end">{u.email}</span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={u.badgeStatus} label={u.badgeLabel} />
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--color-text-secondary)]" dir="ltr">
                      <span className="block text-end">{u.expiresAt ?? 'لا يوجد'}</span>
                    </td>
                    <td className="px-4 py-3 text-end rtl:text-start">
                      <button
                        type="button"
                        onClick={() => setDrawerUserId(u.id)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--color-primary)] hover:bg-[var(--color-surface-secondary)] transition-colors cursor-pointer"
                      >
                        التفاصيل
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Pagination Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--color-text-muted)] pt-1">
        <span>
          Showing page {meta.page} of {meta.totalPages || 1} ({meta.total} total)
        </span>
        <div className="flex items-center gap-1.5">
          {meta.page > 1 ? (
            <Link
              href={pageHref(meta.page - 1)}
              className="inline-flex min-h-[44px] items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-secondary)] text-[var(--color-text-primary)] font-medium transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              Previous
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] opacity-40 cursor-not-allowed">
              <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              Previous
            </span>
          )}

          {meta.page < meta.totalPages ? (
            <Link
              href={pageHref(meta.page + 1)}
              className="inline-flex min-h-[44px] items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-secondary)] text-[var(--color-text-primary)] font-medium transition-colors"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] opacity-40 cursor-not-allowed">
              Next
              <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </span>
          )}
        </div>
      </div>

      <UserDetailsDrawer
        userId={drawerUserId}
        onClose={() => setDrawerUserId(null)}
        onChanged={() => router.refresh()}
      />

      {pendingBulk && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-confirm-title"
          onClick={() => !busy && setPendingBulk(null)}
        >
          <div
            className="w-full max-w-sm rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="bulk-confirm-title" className="text-sm font-bold text-[var(--color-text-primary)]">
              {`${bulkLabel(pendingBulk)} ${selected.size} مستخدم؟`}
            </h3>
            <p className="text-xs text-[var(--color-text-secondary)]">
              العملية دي بتتسجل في سجل التدقيق.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingBulk(null)}
                className="inline-flex min-h-[36px] items-center rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-secondary)] disabled:opacity-50 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void bulk(pendingBulk)}
                className={`inline-flex min-h-[36px] items-center rounded-md px-3 py-1.5 text-xs font-semibold disabled:opacity-50 cursor-pointer ${
                  pendingBulk === 'delete'
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'bg-[var(--color-primary)] text-white hover:opacity-90'
                }`}
              >
                {bulkLabel(pendingBulk)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
