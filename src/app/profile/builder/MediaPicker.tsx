/* eslint-disable @typescript-eslint/no-explicit-any */
'use client'

import { useEffect, useRef, useState } from 'react'
import { X, Search, Image as ImageIcon, Loader2, Upload } from 'lucide-react'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useBuilderI18n } from './i18n/BuilderI18nContext'
import { FileButton } from './ui/FileButton'

// Images live on this server (see /api/media). No external storage service.
const MEDIA_API = '/api/media'

interface StoredFile {
  name: string
  url: string
}

export function MediaPicker({
  userId,
  onClose,
  onSelect,
}: {
  userId?: string
  onClose: () => void
  onSelect: (item: any) => void
}) {
  const { t } = useBuilderI18n()
  const [files, setFiles] = useState<StoredFile[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [externalUrl, setExternalUrl] = useState('')
  const [externalTitle, setExternalTitle] = useState('')
  const [mode, setMode] = useState<'library' | 'external'>('library')
  const [reloadKey, setReloadKey] = useState(0)
  const dialogRef = useRef<HTMLDivElement>(null)
  const titleId = 'media-picker-title'

  // Modal a11y (UI/UX #3): lock background scroll, close on Escape, restore
  // focus to the previously focused control on unmount.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
        return
      }
      // Focus trap: keep Tab cycling inside the dialog.
      if (e.key === 'Tab' && dialogRef.current) {
        const nodes = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        )
        const list = Array.from(nodes).filter((el) => el.offsetParent !== null)
        if (list.length === 0) return
        const first = list[0]
        const last = list[list.length - 1]
        const active = document.activeElement as HTMLElement | null
        if (e.shiftKey) {
          if (!active || active === first || !dialogRef.current.contains(active)) {
            e.preventDefault()
            last.focus()
          }
        } else if (!active || active === last || !dialogRef.current.contains(active)) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    dialogRef.current?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      previouslyFocused?.focus?.()
    }
  }, [onClose])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(MEDIA_API, { cache: 'no-store' })
        if (!res.ok) {
          const body = await res.json().catch(() => ({}))
          throw new Error(body?.error || t('media.uploadFailed'))
        }
        const body = await res.json()
        if (!cancelled) setFiles(Array.isArray(body?.files) ? body.files : [])
      } catch (err: any) {
        if (!cancelled) setError(err?.message || t('media.uploadFailed'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [userId, reloadKey, t])

  const handleUpload = async (file: File) => {
    setUploading(true)
    setError(null)
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await fetch(MEDIA_API, { method: 'POST', body: form })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || t('media.uploadFailed'))
      const entry = { name: body.name, url: body.url }
      setFiles((prev) => [entry, ...prev])
      onSelect({ type: 'external_image', imageUrl: entry.url, title: entry.name })
      onClose()
    } catch (err: any) {
      setError(err?.message || t('media.uploadFailed'))
    } finally {
      setUploading(false)
    }
  }

  const handleSelectFile = (file: StoredFile) => {
    onSelect({ type: 'external_image', imageUrl: file.url, title: file.name })
    onClose()
  }

  const handleAddExternal = () => {
    if (!externalUrl) return
    onSelect({ type: 'external_link', externalUrl, title: externalTitle || externalUrl })
    onClose()
  }

  const filtered = files.filter((f) => f.name.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="bg-[var(--color-surface)] rounded-xl w-full max-w-2xl max-h-[85dvh] flex flex-col shadow-2xl overflow-hidden focus:outline-none"
      >
        <div className="flex items-center justify-between p-4 border-b border-[var(--color-border)]">
          <h2 id={titleId} className="text-lg font-semibold">{t('media.title')}</h2>
          <button
            onClick={onClose}
            aria-label={t('misc.closeAria')}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md p-1 hover:bg-[var(--color-surface-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
          >
            <X className="h-5 w-5 text-[var(--color-text-muted)]" />
          </button>
        </div>

        <div role="tablist" aria-label={t('media.source')} className="flex border-b border-[var(--color-border)]">
          <button
            role="tab"
            aria-selected={mode === 'library'}
            onClick={() => setMode('library')}
            className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-primary)] ${
              mode === 'library' ? 'border-[var(--color-primary)] text-[var(--color-primary)]' : 'border-transparent text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)]'
            }`}
          >
            {t('media.library')}
          </button>
          <button
            role="tab"
            aria-selected={mode === 'external'}
            onClick={() => setMode('external')}
            className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-primary)] ${
              mode === 'external' ? 'border-[var(--color-primary)] text-[var(--color-primary)]' : 'border-transparent text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)]'
            }`}
          >
            {t('media.external')}
          </button>
        </div>

        <div className="p-4 border-b border-[var(--color-border)] bg-[var(--color-surface-secondary)]">
          {mode === 'library' ? (
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" />
                <Input
                  type="search"
                  aria-label={t('media.searchAria')}
                  placeholder={t('placeholder.searchUploads')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="bg-[var(--color-surface)] ps-9"
                />
              </div>
              <FileButton
                accept="image/*"
                disabled={uploading}
                onFiles={(files) => {
                  const file = files?.[0]
                  if (file) void handleUpload(file)
                }}
                aria-label={t('common.upload')}
                className="h-10 shrink-0"
              >
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                <span className="text-xs">{uploading ? t('common.uploading') : t('common.upload')}</span>
              </FileButton>
            </div>
          ) : (
            <p className="text-sm text-[var(--color-text-muted)]">{t('media.externalHint')}</p>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {mode === 'external' ? (
            <div className="space-y-4 max-w-md mx-auto py-8">
              <div>
                <label htmlFor="media-external-url" className="mb-1 block text-sm font-medium">{t('common.url')}</label>
                <Input id="media-external-url" type="url" inputMode="url" autoComplete="off" placeholder={t('placeholder.url')} value={externalUrl} onChange={(e) => setExternalUrl(e.target.value)} />
              </div>
              <div>
                <label htmlFor="media-external-title" className="mb-1 block text-sm font-medium">{t('media.titleOptional')}</label>
                <Input id="media-external-title" placeholder={t('placeholder.externalTitle')} value={externalTitle} onChange={(e) => setExternalTitle(e.target.value)} />
              </div>
              <Button variant="primary" className="w-full" onClick={handleAddExternal} disabled={!externalUrl}>
                {t('media.addLink')}
              </Button>
            </div>
          ) : loading ? (
            <div role="status" className="flex flex-col items-center justify-center h-40 gap-3 text-[var(--color-text-muted)]">
              <Loader2 className="h-6 w-6 animate-spin" />
              <p className="text-sm">{t('media.loading')}</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-3 py-8">
              <p role="alert" className="text-sm text-center text-[var(--color-danger)]">{error}</p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setError(null)
                  setLoading(true)
                  setReloadKey((k) => k + 1)
                }}
              >
                {t('common.tryAgain')}
              </Button>
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--color-text-muted)]">{t('empty.uploads')}</p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {filtered.map((file) => (
                <button
                  key={file.url}
                  onClick={() => handleSelectFile(file)}
                  className="group relative aspect-square overflow-hidden rounded-lg border border-[var(--color-border)] hover:border-[var(--color-primary)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                  title={file.name}
                  aria-label={t('media.selectAria', { name: file.name })}
                >
                  <img src={file.url} alt={file.name} className="h-full w-full object-cover" loading="lazy" />
                  <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-2 py-1 text-[10px] text-white opacity-0 group-hover:opacity-100 transition-opacity">
                    {file.name}
                  </span>
                  <span className="absolute end-1 top-1 rounded bg-[var(--color-surface)] p-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <ImageIcon className="h-3 w-3" />
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
