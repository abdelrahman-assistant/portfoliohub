/* eslint-disable @typescript-eslint/no-explicit-any */
'use client'

import { getAppUrl } from '@/lib/urls'
import { useState, useCallback, useMemo, useEffect, useRef, useDeferredValue } from 'react'
import { flushSync } from 'react-dom'
import {
  ArrowLeft, Monitor, Smartphone, ExternalLink, Globe,
  Undo2, Redo2, CheckCircle, Check, Loader2, AlertCircle,
  GripVertical, Eye, EyeOff, ChevronRight, ChevronUp, ChevronDown, LayoutGrid,
  Palette, Layout, FileText, Menu, X, Sliders, Plus, Trash2, Edit,
  Trophy, Star, Users, Briefcase, Heart, Zap, Target, Award,
  Clock, TrendingUp, Code, Layers, Rocket, PenTool, Sun, Moon,
  ArrowUp, BarChart3, LogOut, Languages, User, AlertTriangle, Lock, Save,
  Copy, LayoutTemplate, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen,
  Sparkles
} from 'lucide-react'
import Link from 'next/link'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { useBuilderI18n } from './i18n/BuilderI18nContext'
import { useConfirm } from './ui/ConfirmModal'
import { Select } from './ui/Select'
import { FileButton } from './ui/FileButton'
import { getFriendlyErrorMessage } from '@/lib/validations/error-messages'
import { isSectionLockedForFree, stripLockedSectionsForFree } from '@/lib/free-sections'
import { isSectionVisible, withSectionVisibility } from '@/lib/section-visibility'
import { getWhatsAppLink, digitsOnly } from '@/lib/whatsapp'
import { getPortfolioLang, pickLang } from '@/lib/portfolio-language'
import { applyInlineEdit } from '@/lib/inline-edit'
import { useRouter, useSearchParams } from 'next/navigation'
import { updatePortfolio, createProjectPage, deleteProjectPage, deleteSection as deletePortfolioSection, publishProfile, unpublishProfile, getOrCreateProfile } from '@/lib/actions/portfolio'
import { uploadToCloudinary } from '@/lib/cloudinary'
import { uploadToR2 } from '@/lib/r2-client'
import {
  experienceDateError,
  experienceYearOptions,
  formatExperienceRange,
  isLegacyExperienceDate,
  isStoredMonth,
  monthOptions,
  parseLegacyExperienceDate,
  presentLabel,
} from '@/lib/experience-dates'
import { ReorderButtons, sortableRowHandleClass } from './ui/ReorderButtons'
import { LivePreview } from './LivePreview'
import { TemplatePickerModal } from './TemplatePickerModal'
import { getConnectedApps, revokeConnectedApp } from '@/lib/actions/mcp'
import { mcpSetupPrompt } from '@/lib/mcp/setup-prompt'
import { resolveTemplateId, type TemplateId } from '@/lib/templates'
import { ProjectPageView } from '@/app/u/[username]/projects/[slug]/ProjectPageView'
import {
  PROJECT_FILE_TYPES,
  PROJECT_MEDIA_ASPECTS,
  normalizeProjectCardVisual,
  normalizeProjectFileType,
  normalizeProjectMediaAspect,
  readProjectItemCardMeta,
  spliceProjectItemCards,
  withProjectItemCardMeta,
  type ProjectItemCardLink,
  type ProjectItemCardMeta,
} from '@/lib/project-card-visuals'
import { NotificationBell } from '@/components/notifications/NotificationBell'
import { ThemeSettings } from './ThemeSettings'
import { ProjectManager } from './ProjectManager'
import { ProjectCardDiagnostics } from './ProjectCardDiagnostics'
import { TestimonialsEditor } from './TestimonialsEditor'
import { GalleryEditor } from './GalleryEditor'
import { FilesEditor } from './FilesEditor'
import { ContactEditor } from './ContactEditor'
import { CustomEditor } from './CustomEditor'
import { EducationEditor } from './EducationEditor'
import { ClientsEditor } from './ClientsEditor'
import { IconPicker } from './ui/IconPicker'
import { ImageDeleteButton } from './ui/ImageDeleteButton'
import { ImageDisplayControl } from './ui/ImageDisplayControl'
import { CvImportModal } from './CvImportModal'

/** Thin drag handle on a desktop panel's inner edge. Dragging toward the
 *  preview narrows the panel (the preview gets the space); dragging away
 *  widens it. Direction-aware (RTL), keyboard-operable, double-click resets. */
function PanelResizeHandle({
  edge, label, current, fallback, min, max, otherWidth, dir, onChange, onCommit,
}: {
  edge: 'start' | 'end'
  label: string
  current: number | null
  fallback: number
  min: number
  max: number
  otherWidth: number
  dir: string
  onChange: (w: number | null) => void
  onCommit: (w: number | null) => void
}) {
  const drag = useRef<{ x: number; w: number } | null>(null)
  const [active, setActive] = useState(false)
  const sign = (edge === 'end' ? 1 : -1) * (dir === 'rtl' ? -1 : 1)
  const clamp = (w: number) => {
    const room = typeof window === 'undefined' ? max : window.innerWidth - otherWidth - 360
    return Math.max(min, Math.min(Math.min(max, Math.max(min, room)), w))
  }
  const width = current ?? fallback
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Math.round(width)}
      tabIndex={0}
      title={label}
      data-panel-resize={edge}
      onPointerDown={(e) => {
        e.preventDefault()
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        drag.current = { x: e.clientX, w: width }
        setActive(true)
      }}
      onPointerMove={(e) => {
        if (!drag.current) return
        onChange(clamp(drag.current.w + (e.clientX - drag.current.x) * sign))
      }}
      onPointerUp={(e) => {
        if (!drag.current) return
        const w = clamp(drag.current.w + (e.clientX - drag.current.x) * sign)
        drag.current = null
        setActive(false)
        onChange(w)
        onCommit(w)
      }}
      onPointerCancel={() => { drag.current = null; setActive(false) }}
      onDoubleClick={() => { onChange(null); onCommit(null) }}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 48 : 16
        let w: number | null = null
        if (e.key === 'ArrowLeft') w = clamp(width - step * sign)
        if (e.key === 'ArrowRight') w = clamp(width + step * sign)
        if (e.key === 'Home') w = min
        if (e.key === 'End') w = clamp(max)
        if (w == null) return
        e.preventDefault()
        onChange(w)
        onCommit(w)
      }}
      className={`absolute inset-y-0 ${edge === 'end' ? 'end-0' : 'start-0'} z-20 w-2 cursor-col-resize touch-none select-none transition-colors hover:bg-[var(--color-primary)]/30 focus-visible:bg-[var(--color-primary)]/40 focus-visible:outline-none ${active ? 'bg-[var(--color-primary)]/50' : ''}`}
    />
  )
}

function UploadOverlay({ active, label, progress }: { active: boolean; label: string; progress?: number }) {
  if (!active) return null
  const percent = Math.max(0, Math.min(100, Math.round(progress ?? 0)))
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-label={label}
      className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 rounded-[inherit] bg-black/55"
    >
      <Loader2 className="h-4 w-4 animate-spin text-white" aria-hidden="true" />
      <span className="text-[10px] font-bold tabular-nums text-white">{percent}%</span>
      <span className="mt-0.5 h-1 w-10 overflow-hidden rounded-full bg-white/30" aria-hidden="true">
        <span
          className="block h-full rounded-full bg-white transition-[width] duration-150"
          style={{ width: `${percent}%` }}
        />
      </span>
    </div>
  )
}

type ImagePosition = { x: number; y: number }

function clampImagePosition(value: any): ImagePosition {
  const x = Number(value?.x)
  const y = Number(value?.y)
  return {
    x: Number.isFinite(x) ? Math.min(100, Math.max(0, x)) : 50,
    y: Number.isFinite(y) ? Math.min(100, Math.max(0, y)) : 50,
  }
}

// LinkedIn-style focal point picker: drag inside the frame (or use the two
// sliders) to choose which part of the image stays visible when `object-fit:
// cover` crops it. Values are percentages, stored with the image's owner.
function ImagePositionControl({
  src,
  value,
  onChange,
  variant = 'square',
  uploading = false,
  progress = 0,
  label,
}: {
  src: string
  value?: ImagePosition | null
  onChange: (next: ImagePosition) => void
  variant?: 'square' | 'wide'
  uploading?: boolean
  progress?: number
  label: string
}) {
  const { locale } = useBuilderI18n()
  const ar = locale === 'ar'
  const position = clampImagePosition(value)
  const frameRef = useRef<HTMLDivElement | null>(null)
  const draggingRef = useRef(false)

  const updateFromPointer = (clientX: number, clientY: number) => {
    const rect = frameRef.current?.getBoundingClientRect()
    if (!rect || rect.width <= 0 || rect.height <= 0) return
    onChange({
      x: Math.min(100, Math.max(0, Math.round(((clientX - rect.left) / rect.width) * 100))),
      y: Math.min(100, Math.max(0, Math.round(((clientY - rect.top) / rect.height) * 100))),
    })
  }

  const slider = (axis: 'x' | 'y') => (
    <label className="flex items-center gap-2 text-[11px] font-medium text-[var(--color-text-muted)]">
      <span className="w-16 shrink-0">{axis === 'x' ? (ar ? 'أفقي' : 'Horizontal') : (ar ? 'رأسي' : 'Vertical')}</span>
      <input
        type="range"
        dir="ltr"
        min={0}
        max={100}
        value={position[axis]}
        onChange={(event) => onChange({ ...position, [axis]: Number(event.target.value) })}
        aria-label={axis === 'x' ? (ar ? 'الموضع الأفقي' : 'Horizontal position') : (ar ? 'الموضع الرأسي' : 'Vertical position')}
        className="h-1.5 flex-1 cursor-pointer accent-[var(--color-primary)]"
      />
      <span className="w-8 text-end font-mono tabular-nums">{position[axis]}%</span>
    </label>
  )

  return (
    <div className="space-y-2.5">
      <div
        ref={frameRef}
        dir="ltr"
        role="group"
        aria-label={label}
        className={`relative touch-none overflow-hidden border border-[var(--color-border)] bg-[var(--color-surface-secondary)] shadow-sm ${
          variant === 'wide' ? 'h-28 w-full rounded-lg' : 'h-32 w-32 rounded-xl'
        } ${uploading ? 'cursor-progress' : 'cursor-move'}`}
        onPointerDown={(event) => {
          if (uploading) return
          draggingRef.current = true
          event.currentTarget.setPointerCapture(event.pointerId)
          updateFromPointer(event.clientX, event.clientY)
        }}
        onPointerMove={(event) => {
          if (!draggingRef.current || uploading) return
          updateFromPointer(event.clientX, event.clientY)
        }}
        onPointerUp={(event) => {
          draggingRef.current = false
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId)
          }
        }}
        onPointerCancel={() => {
          draggingRef.current = false
        }}
      >
        {variant === 'wide' ? (
          <div
            className="absolute inset-0 bg-no-repeat"
            style={{
              backgroundImage: `url("${src}")`,
              backgroundSize: 'cover',
              backgroundPosition: `${position.x}% ${position.y}%`,
            }}
          />
        ) : (
          <img
            src={src}
            alt=""
            draggable={false}
            className="h-full w-full select-none object-cover"
            style={{ objectPosition: `${position.x}% ${position.y}%` }}
          />
        )}
        {!uploading && (
          <span
            className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-black/30 shadow-[0_0_0_2px_rgba(0,0,0,0.35)]"
            style={{ left: `${position.x}%`, top: `${position.y}%` }}
            aria-hidden="true"
          />
        )}
        <UploadOverlay active={uploading} progress={progress} label={label} />
      </div>
      <div className="space-y-1.5">
        {slider('x')}
        {slider('y')}
      </div>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] leading-snug text-[var(--color-text-muted)]">
          {ar
            ? 'اسحب داخل الإطار أو استخدم المنزلقين لاختيار أفضل جزء يظهر من الصورة.'
            : 'Drag inside the frame or use the sliders to choose the best visible part of the image.'}
        </p>
        <button
          type="button"
          onClick={() => onChange({ x: 50, y: 50 })}
          className="shrink-0 cursor-pointer rounded-md border border-[var(--color-border)] px-2 py-1 text-[11px] font-semibold text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-text-primary)]"
        >
          {ar ? 'إعادة الضبط' : 'Reset'}
        </button>
      </div>
    </div>
  )
}

function ProjectPagePreview({
  profile,
  projectPage,
  templateOverride,
  htmlProfile,
}: {
  profile: any
  projectPage: any
  templateOverride?: TemplateId | null
  htmlProfile?: any
}) {
  // The public page and the builder preview intentionally render the exact
  // same component. The preview only disables navigation and lets the shared
  // page fill the preview container (sticky footer included).
  return (
    <div className="relative h-full w-full overflow-y-auto @container">
      <ProjectPageView
        profile={profile}
        projectPage={projectPage}
        preview
        templateOverride={templateOverride}
        htmlProfile={htmlProfile}
      />
    </div>
  )
}

// The preview is inline (no iframe). ClassicTemplate uses container-query
// breakpoints, so its layout follows the preview box width rather than the
// browser window: the phone frame shows a real mobile layout and the desktop
// canvas shows the desktop layout even on a phone. Both are draft-driven.
// Item 8: one labelled text field that, in bilingual mode, renders a second
// `{en,ar}` input — stored in the existing shape item fields already validate
// (lstringOrText). Flat legacy strings show in the EN box and upgrade to
// `{en}` on first edit; the renderer falls back to the other language.
function BiField({ idBase, label, value, showEn, showAr, onChange, multiline, placeholderEn, placeholderAr }: {
  idBase: string
  label: string
  value: any
  showEn: boolean
  showAr: boolean
  onChange: (lang: 'ar' | 'en', val: string) => void
  multiline?: boolean
  placeholderEn?: string
  placeholderAr?: string
}) {
  const obj = value && typeof value === 'object' ? value : {}
  // Legacy flat strings must never be hidden: a single-language portfolio
  // (showAr only, say) would otherwise render the stored value in the hidden
  // EN box. Fall the flat value into whichever box is visible.
  const flat = typeof value === 'string' ? value : ''
  const en = obj.en || flat
  const ar = obj.ar || flat
  const base = 'w-full rounded-lg border border-[var(--color-border)] bg-transparent text-[15px] text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-primary)]'
  return (
    <div className="space-y-3">
      {showEn && (
        <div>
          <label htmlFor={`${idBase}-en`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{showAr ? `${label} (English)` : label}</label>
          {multiline ? (
            <textarea id={`${idBase}-en`} value={en} onChange={e => onChange('en', e.target.value)} placeholder={placeholderEn} className={`${base} min-h-[100px] resize-y p-3`} />
          ) : (
            <Input id={`${idBase}-en`} value={en} onChange={e => onChange('en', e.target.value)} placeholder={placeholderEn} className={`${base} min-h-[44px] h-[44px] px-[12px] py-[10px]`} />
          )}
        </div>
      )}
      {showAr && (
        <div dir="rtl">
          <label htmlFor={`${idBase}-ar`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{showEn ? `${label} (عربي)` : label}</label>
          {multiline ? (
            <textarea id={`${idBase}-ar`} value={ar} onChange={e => onChange('ar', e.target.value)} placeholder={placeholderAr} className={`${base} min-h-[100px] resize-y p-3 text-right`} />
          ) : (
            <Input id={`${idBase}-ar`} value={ar} onChange={e => onChange('ar', e.target.value)} placeholder={placeholderAr} className={`${base} min-h-[44px] h-[44px] px-[12px] py-[10px] text-right`} />
          )}
        </div>
      )}
    </div>
  )
}

function FormCard({ children, title, subtitle, action }: { children: React.ReactNode, title?: string, subtitle?: string, action?: React.ReactNode }) {
  return (
    <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl p-5 shadow-sm space-y-4">
      {(title || action) && (
        <div className="flex items-center justify-between mb-1">
          <div>
            {title && <h3 className="text-[13px] font-bold text-[var(--color-text-primary)]">{title}</h3>}
            {subtitle && <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">{subtitle}</p>}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      <div className="space-y-4">
        {children}
      </div>
    </div>
  )
}

function AddActionCard({ onClick, label, icon: Icon = Plus }: { onClick: () => void, label: string, icon?: any }) {
  return (
    <button
      onClick={onClick}
      className="w-full py-3 px-4 flex items-center justify-center gap-2 border-2 border-dashed border-[var(--color-border)] rounded-xl text-[var(--color-text-muted)] hover:text-[var(--color-primary)] hover:border-[var(--color-primary)]/50 hover:bg-[var(--color-primary)]/5 transition-all cursor-pointer font-medium text-[13px]"
      type="button"
    >
      <Icon className="w-4 h-4" />
      {label}
    </button>
  )
}

function ItemCard({ children, title, subtitle, onRemove, onEdit }: { children: React.ReactNode, title?: string, subtitle?: string, onRemove?: () => void, onEdit?: () => void }) {
  const { t } = useBuilderI18n()
  const confirm = useConfirm()

  const handleRemove = async () => {
    const ok = await confirm({
      title: t('confirm.removeItemTitle'),
      message: t('confirm.removeItemMessage'),
      confirmLabel: t('confirm.confirm'),
      cancelLabel: t('confirm.cancel'),
      destructive: true,
    })
    if (ok) onRemove?.()
  }

  return (
    <div className="p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-secondary)] space-y-3 relative group">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          {title && <h4 className="text-[13px] font-semibold text-[var(--color-text-primary)] truncate">{title}</h4>}
          {subtitle && <p className="text-[11px] text-[var(--color-text-muted)] truncate mt-0.5">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
          {onEdit && (
            <button aria-label={t('common.editItem')} onClick={onEdit} className="p-1.5 text-[var(--color-text-muted)] hover:text-[var(--color-primary)] bg-[var(--color-surface)] rounded-md border border-[var(--color-border)] shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]">
              <PenTool className="w-3.5 h-3.5" />
            </button>
          )}
          {onRemove && (
            <button
              aria-label={t('common.removeItem')}
              onClick={() => void handleRemove()}
              className="p-1.5 text-[var(--color-text-muted)] hover:text-[var(--color-danger)] bg-[var(--color-surface)] rounded-md border border-[var(--color-border)] shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
      <div className="space-y-3">
        {children}
      </div>
    </div>
  )
}

// Experience items live inside the section content as a plain array, so their
// order is the array order. dnd-kit needs a stable id per row. Rows saved with
// an id use it; legacy rows without one get a stable per-object uid. The uid
// lives under a Symbol key, so JSON.stringify never persists it while object
// spread carries it through edits — ids survive reorders and edits without
// remounting rows. Duplicate ids are disambiguated.
const EXPERIENCE_UID = Symbol('experienceUid')
let experienceUidCounter = 0

function experienceSortableIds(items: any[]): string[] {
  const seen = new Map<string, number>()
  return items.map((item) => {
    let raw: string
    if (typeof item?.id === 'string' && item.id.trim()) {
      raw = item.id.trim()
    } else {
      if (!item[EXPERIENCE_UID]) item[EXPERIENCE_UID] = `experience-item-${++experienceUidCounter}`
      raw = item[EXPERIENCE_UID]
    }
    const count = seen.get(raw) ?? 0
    seen.set(raw, count + 1)
    return count === 0 ? raw : `${raw}--${count}`
  })
}

function SortableExperienceRow({
  id,
  index,
  total,
  title,
  subtitle,
  logo,
  selected,
  dragHandleLabel,
  moveUpLabel,
  moveDownLabel,
  selectLabel,
  removeLabel,
  onSelect,
  onMoveUp,
  onMoveDown,
  onDelete,
}: {
  id: string
  index: number
  total: number
  title: string
  subtitle: string
  logo?: string
  selected?: boolean
  dragHandleLabel: string
  moveUpLabel: string
  moveDownLabel: string
  selectLabel: string
  removeLabel: string
  onSelect: () => void
  onMoveUp: () => void
  onMoveDown: () => void
  onDelete: () => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-experience-row={id}
      data-selected={selected ? 'true' : undefined}
      className={`flex items-center justify-between rounded-lg border bg-[var(--color-surface)] p-3 transition-all ${
        selected ? 'border-[var(--color-primary)]' : 'border-[var(--color-border)]'
      } ${
        isDragging ? 'z-50 opacity-60 shadow-lg ring-2 ring-[var(--color-primary)]' : ''
      }`}
    >
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <div
          {...attributes}
          {...listeners}
          aria-label={dragHandleLabel}
          data-experience-row-handle
          className={sortableRowHandleClass}
        >
          <GripVertical className="h-4 w-4" aria-hidden="true" />
        </div>

        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--color-surface-secondary)] text-[var(--color-text-muted)]" aria-hidden="true">
          {logo ? (
            <img src={logo} alt="" className="h-9 w-9 rounded-md object-cover" />
          ) : (
            <Briefcase className="h-4 w-4" aria-hidden="true" />
          )}
        </span>

        <button
          type="button"
          onClick={onSelect}
          aria-label={selectLabel}
          aria-current={selected ? 'true' : undefined}
          className="min-w-0 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
        >
          <span className="block truncate text-sm font-medium text-[var(--color-text-primary)]">{title}</span>
          <span className="block text-[10px] text-[var(--color-text-muted)]">{subtitle}</span>
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <ReorderButtons
          index={index}
          total={total}
          upLabel={moveUpLabel}
          downLabel={moveDownLabel}
          onMoveUp={onMoveUp}
          onMoveDown={onMoveDown}
        />

        <button
          type="button"
          aria-label={selectLabel}
          title={selectLabel}
          onClick={onSelect}
          className="rounded p-1.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)] hover:text-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
        >
          <Edit className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          aria-label={removeLabel}
          title={removeLabel}
          onClick={onDelete}
          className="rounded p-1.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)] hover:text-[var(--color-danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

function SortableSectionItem({
  sec,
  isSelected,
  isVisible,
  locked,
  onSelect,
  onToggleVisibility,
  onDuplicate,
  onDelete,
}: {
  sec: any
  isSelected: boolean
  isVisible: boolean
  locked?: boolean
  onSelect: () => void
  onToggleVisibility: (e: React.MouseEvent) => void
  onDuplicate?: () => void
  onDelete?: () => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: sec.id })
  const { t } = useBuilderI18n()

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={onSelect}
      aria-disabled={locked || undefined}
      title={locked ? t('sections.lockedTitle') : undefined}
      className={`group flex items-center justify-between p-2.5 rounded-lg border transition-all ${
        locked
          ? 'opacity-50 cursor-not-allowed border-transparent bg-white/40 dark:bg-white/[0.03]'
          : 'cursor-pointer'
      } ${
        isSelected && !locked
          ? 'bg-[var(--color-surface)] border-[var(--color-primary)] shadow-sm text-[var(--color-primary)] font-semibold'
          : locked
            ? 'text-[var(--color-text-muted)]'
            : 'border-transparent bg-white/60 dark:bg-white/5 hover:bg-white dark:hover:bg-white/10 hover:border-[var(--color-border)] text-[var(--color-text-primary)]'
      } ${isDragging ? 'z-50 shadow-md' : ''}`}
    >
      <div className="flex items-center gap-2 truncate">
        {locked ? (
          <span className="p-1 rounded flex items-center justify-center shrink-0 -ms-1" aria-hidden="true">
            <Lock className="h-3.5 w-3.5 text-[var(--color-text-muted)] shrink-0" />
          </span>
        ) : (
          <div
            {...attributes}
            {...listeners}
            onClick={(e) => e.stopPropagation()}
            aria-label={t('sections.dragReorder')}
            className="cursor-grab active:cursor-grabbing p-1 -ms-1 rounded hover:bg-black/5 dark:hover:bg-white/10 touch-none flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
            title={t('sections.dragReorder')}
          >
            <GripVertical className="h-3.5 w-3.5 text-[var(--color-text-muted)] opacity-60 group-hover:opacity-100 shrink-0" />
          </div>
        )}
        <span className="text-xs capitalize truncate">{t(`section.${sec.sectionType}`)}</span>
        {locked && (
          <span className="rounded-full bg-[#D4A017]/15 px-1.5 py-0.5 text-[9px] font-bold text-[#8a6d0b] dark:text-[#e8c547] shrink-0">
            {t('sections.pro')}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {locked ? (
          <Lock className="h-3.5 w-3.5 text-[var(--color-text-muted)]" aria-hidden="true" />
        ) : (
          <>
            {/* Eye visibility toggle */}
            <button
              onClick={onToggleVisibility}
              aria-label={isVisible ? t('sections.hideAria', { name: t(`section.${sec.sectionType}`) }) : t('sections.showAria', { name: t(`section.${sec.sectionType}`) })}
              aria-pressed={isVisible}
              className={`p-1 rounded hover:bg-[var(--color-surface-hover)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                isVisible ? 'text-[var(--color-text-secondary)]' : 'text-[var(--color-text-muted)] opacity-50'
              }`}
              title={isVisible ? t('sections.hideTitle') : t('sections.showTitle')}
            >
              {isVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            </button>

            {onDuplicate && (
              <button
                onClick={(e) => { e.stopPropagation(); onDuplicate() }}
                aria-label={t('sections.duplicateAria', { name: t(`section.${sec.sectionType}`) })}
                title={t('sections.duplicate')}
                className="p-1 rounded text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-primary)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            )}

            {onDelete && (
              <button
                onClick={(e) => { e.stopPropagation(); onDelete() }}
                aria-label={t('sections.deleteAria', { name: t(`section.${sec.sectionType}`) })}
                title={t('sections.delete')}
                className="p-1 rounded text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-danger)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}

            {/* Chevron */}
            <ChevronRight
              className={`h-3.5 w-3.5 text-[var(--color-text-muted)] transition-transform ${
                isSelected ? 'rotate-90 text-[var(--color-primary)]' : 'rtl:rotate-180'
              }`}
            />
          </>
        )}
      </div>
    </div>
  )
}

const VALID_PROJECT_ITEM_TYPES = [
  'workspace_strategy',
  'workspace_content',
  'workspace_media',
  'external_link',
  'external_text',
  'external_image',
]

// Sections locked behind a paid subscription (FREE plan). Free users can
// view/edit: hero, about, projects (section), footer (+ contact/gallery/files/custom).
// Locked: experience, skills, services, testimonials (+ project pages & analytics).
// Single source of truth lives in @/lib/free-sections (also used to strip
// locked sections from preview + public output).
// Builder chrome strings live in ./i18n/dictionaries. Only the builder's
// surrounding chrome (nav / tabs / status / publish) follows the builder UI
// language; the portfolio canvas keeps its own language and direction.

const BUILDER_DARK_KEY = 'portfoliohub-builder-dark'

// Local-only draft autosave (Phase 2): protects against losing unsaved work
// on refresh/close. Per-profile, stored in localStorage, never sent to server.
const BUILDER_DRAFT_PREFIX = 'portfoliohub-builder-draft:'

// Runtime project-card diagnostics are a local-development tool only. The
// production bundle never mounts the panel nor forwards editor state to it.
const CARD_DIAGNOSTICS_ENABLED = process.env.NODE_ENV !== 'production'
// Keep the diagnostic effects/logs available in development, but do not render
// the floating "Card diagnostics · dev only" panel in the Builder UI.
const CARD_DIAGNOSTICS_PANEL_VISIBLE = false

// Shown when the mobile "Go Live" button is tapped before publishing.
function ensureValidProjectItemTypes(projectPages: any[]) {
  if (!projectPages) return []
  return projectPages.map((proj: any) => ({
    ...proj,
    items: (proj.items || []).map((item: any) => ({
      ...item,
      type: item.type && VALID_PROJECT_ITEM_TYPES.includes(item.type) ? item.type : 'external_link',
    })),
  }))
}

function localBuilderId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14)
  return `${prefix}_${random}`
}

function randomBuilderId(prefix: string): string {
  // Server-side creation is triggered by the `new-` prefix. The readable
  // `custom_…`/`education_…` part keeps the id unique per instance.
  return `new-${localBuilderId(prefix)}`
}

function copyTitle(title: any, lang: 'en' | 'ar' = 'en'): any {
  if (title && typeof title === 'object' && !Array.isArray(title)) {
    return {
      ...title,
      en: `${title.en || ''} (copy)`.trim(),
      ar: `${title.ar || ''} (نسخة)`.trim(),
    }
  }
  if (typeof title === 'string' && title.trim()) {
    return `${title} ${lang === 'ar' ? '(نسخة)' : '(copy)'}`
  }
  return title
}

// Duplicated sections must not share nested objects with the original.
function deepClone<T>(value: T): T {
  if (typeof structuredClone === 'function') return structuredClone(value)
  return JSON.parse(JSON.stringify(value)) as T
}

/** Minimal shape shared by cards and content pages in `profile.projectPages`. */
type BuilderProjectPageRow = {
  id: string
  title?: string | null
  slug?: string | null
  showInProjects?: boolean
  linkedPageSlug?: string | null
  content?: unknown
  isPublished?: boolean | null
}

/** Cards are home-page entries; pages are the detail pages that hold content. */
function isProjectCard(row: BuilderProjectPageRow): boolean {
  return row.showInProjects !== false
}

/** Page slug a card points at (top-level field or legacy `content` mirror). */
function linkedPageSlugOf(row: BuilderProjectPageRow): string {
  if (typeof row.linkedPageSlug === 'string' && row.linkedPageSlug.trim() !== '') {
    return row.linkedPageSlug.trim()
  }
  if (row.content && typeof row.content === 'object' && !Array.isArray(row.content)) {
    const slug = (row.content as Record<string, unknown>).linkedPageSlug
    if (typeof slug === 'string') return slug.trim()
  }
  return ''
}

function getProfileSnapshot(p: any): string {
  if (!p) return ''
  return JSON.stringify({
    id: p.id,
    username: p.username,
    avatarUrl: p.avatarUrl,
    appearance: p.appearance,
    localized: p.localized,
    contactLinks: p.contactLinks,
    sections: p.pages?.[0]?.sections,
    projectPages: p.projectPages,
  })
}

function ProfileMenu({
  displayName,
  onToggleLocale,
  dark,
  onToggleDark,
  onLogout,
}: {
  displayName: string
  onToggleLocale: () => void
  dark: boolean
  onToggleDark: () => void
  onLogout: () => void
}) {
  const { locale, t } = useBuilderI18n()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const rowClass =
    'w-full flex items-center gap-2.5 px-3 py-2 min-h-[44px] text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-secondary)] transition-colors cursor-pointer text-start'

  return (
    <div ref={rootRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        className="flex h-11 min-h-[44px] w-11 min-w-[44px] rounded-full overflow-hidden border border-[var(--color-border)] bg-[var(--color-surface-secondary)] items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-primary)] hover:border-[var(--color-primary)] transition-colors cursor-pointer"
        title={displayName}
        aria-label={t('menu.profileMenu')}
        aria-expanded={open}
      >
        <User className="h-4 w-4" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute end-0 top-12 z-50 w-52 max-w-[calc(100vw-2rem)] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xl overflow-hidden"
        >
          <div className="px-3 py-2.5 border-b border-[var(--color-border)]">
            <p className="text-xs font-bold truncate">{displayName}</p>
          </div>
          <button
            onClick={() => {
              onToggleLocale()
              setOpen(false)
            }}
            className={rowClass}
          >
            <Languages className="h-4 w-4 text-[var(--color-text-muted)]" />
            <span className="flex-1">
              {locale === 'ar' ? t('menu.switchToEnglish') : t('menu.switchToArabic')}
            </span>
            <span className="text-[10px] font-bold uppercase text-[var(--color-text-muted)]">
              {locale === 'ar' ? 'EN' : 'عربي'}
            </span>
          </button>
          <button
            onClick={() => {
              onToggleDark()
              setOpen(false)
            }}
            className={rowClass}
          >
            {dark ? (
              <Sun className="h-4 w-4 text-[var(--color-text-muted)]" />
            ) : (
              <Moon className="h-4 w-4 text-[var(--color-text-muted)]" />
            )}
            <span className="flex-1">{dark ? t('menu.lightMode') : t('menu.darkMode')}</span>
          </button>
          <button
            onClick={() => {
              setOpen(false)
              onLogout()
            }}
            className={`${rowClass} border-t border-[var(--color-border)]`}
          >
            <LogOut className="h-4 w-4 text-[var(--color-text-muted)]" />
            <span className="flex-1">{t('menu.logout')}</span>
          </button>
        </div>
      )}
    </div>
  )
}

function AiConnectPanel({ serverUrl }: { serverUrl: string }) {
  const { t } = useBuilderI18n()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const [data, setData] = useState<Awaited<ReturnType<typeof getConnectedApps>> | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  const [showConnect, setShowConnect] = useState(false)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    getConnectedApps()
      .then((d) => setData(d))
      .catch(() => setData({ apps: [], recentCalls: [] }))
  }, [open])

  async function copy(text: string, key: string) {
    await navigator.clipboard.writeText(text)
    setCopied(key)
    setTimeout(() => setCopied(null), 1500)
  }

  const apps = data?.apps ?? []
  const hasApps = apps.length > 0
  const connectInfoVisible = data !== null && (!hasApps || showConnect)

  return (
    <div ref={rootRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t('ai.connect')}
        title={t('ai.connect')}
        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-[var(--color-border)] bg-transparent px-2.5 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer"
      >
        <Sparkles className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{t('ai.connect')}</span>
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={t('ai.title')}
          className="absolute end-0 top-12 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xl p-3"
        >
          <p className="text-xs font-bold text-[var(--color-text-primary)]">{t('ai.title')}</p>
          {data === null && <p className="mt-2 text-xs text-[var(--color-text-muted)]">…</p>}
          {data !== null && !hasApps && (
            <p className="mt-2 text-xs text-[var(--color-text-muted)]" data-testid="ai-none">{t('ai.none')}</p>
          )}
          {hasApps && (
            <ul className="mt-2 divide-y divide-[var(--color-border)]" data-testid="ai-apps">
              {apps.map((a) => (
                <li key={a.key} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                  <span className="min-w-0 truncate font-medium text-[var(--color-text-primary)]">
                    {a.name}{a.kind === 'token' ? ` (${t('ai.personalToken')})` : ''}
                  </span>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true)
                      try {
                        await revokeConnectedApp(a.tokenId ? { tokenId: a.tokenId } : { clientIds: a.clientIds })
                        setData(await getConnectedApps())
                      } finally {
                        setBusy(false)
                      }
                    }}
                    className="shrink-0 rounded-md border border-[var(--color-danger)]/40 px-2 py-1 text-[11px] font-medium text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10 cursor-pointer disabled:opacity-50"
                  >
                    {t('ai.disconnect')}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {hasApps && (
            <button
              onClick={() => setShowConnect((v) => !v)}
              className="mt-2 text-[11px] font-medium text-[var(--color-primary)] hover:underline cursor-pointer"
            >
              {showConnect ? t('ai.hideConnect') : t('ai.connectAnother')}
            </button>
          )}
          {connectInfoVisible && (
            <div className="mt-2 space-y-2">
              <p className="text-[11px] text-[var(--color-text-muted)]">{t('ai.hint')}</p>
              <div className="flex items-center gap-1.5">
                <code className="flex-1 overflow-x-auto rounded-md bg-[var(--color-surface-secondary)] px-2 py-1.5 text-[11px] text-[var(--color-text-primary)]" data-testid="ai-mcp-url">{serverUrl}</code>
                <button
                  onClick={() => copy(serverUrl, 'url')}
                  className="shrink-0 rounded-md border border-[var(--color-border)] px-2 py-1.5 text-[11px] font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                >
                  {copied === 'url' ? t('ai.copied') : t('ai.copy')}
                </button>
              </div>
              <button
                onClick={() => copy(mcpSetupPrompt(serverUrl), 'prompt')}
                className="w-full rounded-md bg-[var(--color-primary)] px-2 py-2 text-xs font-semibold text-[var(--on-primary)] hover:opacity-90 cursor-pointer"
              >
                {copied === 'prompt' ? t('ai.copied') : t('ai.copyPrompt')}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function BuilderClient({
  initialProfile,
  initialSubscriptionState = 'NONE',
  whatsappNumber = '',
  cvExternalProcessing = false,
  mcpServerUrl = '',
}: {
  initialProfile: any
  initialSubscriptionState?: string
  whatsappNumber?: string
  cvExternalProcessing?: boolean
  mcpServerUrl?: string
}) {
  const { toast } = useToast()
  const { locale, dir, t, toggleLocale } = useBuilderI18n()
  const confirm = useConfirm()
  // Chrome labels used across the header/tabs. Kept as an object so the
  // existing JSX stays readable; all values come from the builder dictionary.
  const L = {
    builderTitle: t('labels.builderTitle'),
    saveSaving: t('labels.saveSaving'),
    unsaved: t('labels.unsaved'),
    saved: t('labels.saved'),
    saveFailed: t('labels.saveFailed'),
    publish: t('labels.publish'),
    unpublish: t('labels.unpublish'),
    publishing: t('labels.publishing'),
    unpublishing: t('labels.unpublishing'),
    published: t('labels.published'),
    unpublished: t('labels.unpublished'),
    sections: t('labels.sections'),
    pages: t('labels.pages'),
    edit: t('labels.edit'),
    preview: t('labels.preview'),
    saveChanges: t('labels.saveChanges'),
    savedChanges: t('labels.savedChanges'),
    navigation: t('labels.navigation'),
    openSections: t('labels.openSections'),
    openEditor: t('labels.openEditor'),
    viewPreview: t('labels.viewPreview'),
    goLive: t('labels.goLive'),
    publishAria: t('labels.publishAria'),
    unpublishAria: t('labels.unpublishAria'),
  }
  const router = useRouter()

  // FREE plan = anything that is not an active/paid state. Locked features
  // (experience/skills/services/testimonials/project pages/analytics) show a
  // lock + upgrade toast instead of opening.
  const isFreePlan = initialSubscriptionState !== 'ACTIVE' && initialSubscriptionState !== 'GRACE'
  // Every upgrade touchpoint (banner, locked-section toasts, CTAs) funnels
  // to WhatsApp using the platform number from settings.
  const upgradeHref = getWhatsAppLink(whatsappNumber) ?? '/profile/subscription'
  const hasWhatsapp = digitsOnly(whatsappNumber).length > 0
  const lockedToastAction = useMemo(
    () =>
      hasWhatsapp
        ? {
            label: t('locked.whatsappAction'),
            onClick: () => window.open(upgradeHref, '_blank', 'noopener,noreferrer'),
          }
        : undefined,
    [hasWhatsapp, upgradeHref, t],
  )
  const showLockedToast = useCallback(() => {
    toast('warning', t('locked.feature'), lockedToastAction)
  }, [toast, lockedToastAction, t])

  const handleLogout = async () => {
    // Privacy on shared devices: never leave this user's unsaved draft behind.
    try {
      if (profile?.id) window.localStorage.removeItem(`${BUILDER_DRAFT_PREFIX}${profile.id}`)
    } catch {
      /* storage unavailable — ignore */
    }
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } catch {
      // cookie cleared server-side anyway on next load; proceed to login
    }
    router.push('/login')
    router.refresh()
  }
  const [cvImportOpen, setCvImportOpen] = useState(false)
  const [profile, setProfile] = useState(() => {
    if (!initialProfile?.pages?.[0]?.sections) return initialProfile
    let sections = [...(initialProfile.pages[0].sections || [])]
    let migrated = false

    // Contact is a first-class section type (Sprint F3): never converted
    // or removed here. Only ensure a footer exists for old profiles.
    if (!sections.some((s: any) => s.sectionType === 'footer')) {
      const maxOrder = sections.reduce((max: number, s: any) => Math.max(max, s.sectionOrder || 0), 0)
      sections.push({
        id: `new-footer-${Date.now()}`,
        sectionType: 'footer',
        sectionOrder: maxOrder + 1,
        content: {
          headline: { en: 'Work with me', ar: 'تواصل معي' },
          subheading: { en: "Let's build something great together.", ar: 'دعنا نبني شيئاً رائعاً معاً.' },
          links: initialProfile.contactLinks || [],
        },
        settings: { isVisible: true },
      })
      migrated = true
    }

    // Older profiles may predate the skills section entirely, which left no
    // place to add skill groups. Insert one just before the footer and shift
    // everything after it so the rendered order stays stable.
    if (!sections.some((s: any) => s.sectionType === 'skills')) {
      const footer = sections.find((s: any) => s.sectionType === 'footer')
      const insertOrder = footer
        ? footer.sectionOrder
        : sections.reduce((max: number, s: any) => Math.max(max, s.sectionOrder || 0), 0) + 1
      sections = sections.map((s: any) =>
        (s.sectionOrder || 0) >= insertOrder ? { ...s, sectionOrder: (s.sectionOrder || 0) + 1 } : s,
      )
      sections.push({
        id: `new-skills-${Date.now()}`,
        sectionType: 'skills',
        sectionOrder: insertOrder,
        content: {
          heading: { en: 'Skills & Expertise', ar: 'المهارات والخبرات' },
          groups: [],
        },
        settings: { isVisible: true },
      })
      migrated = true
    }

    // Promote the legacy flat `content.skills` list into the group editor so
    // old skills stay visible and can be extended with new groups.
    sections = sections.map((s: any) => {
      if (s.sectionType !== 'skills') return s
      const content = s.content || {}
      const groups = Array.isArray(content.groups) ? content.groups : []
      const hasGroups = groups.some(
        (g: any) => Array.isArray(g?.skills) && g.skills.some((sk: any) => sk && typeof sk.name === 'string' && sk.name.trim()),
      )
      const legacy = Array.isArray(content.skills)
        ? content.skills.filter((name: unknown) => typeof name === 'string' && name.trim())
        : []
      if (hasGroups || legacy.length === 0) return s
      migrated = true
      return {
        ...s,
        content: {
          ...content,
          groups: [{
            name: 'Skills',
            skills: legacy.map((name: string) => ({ name, percentage: 80 })),
          }],
        },
      }
    })

    // Ensure clients section exists: default order after projects (before testimonials/footer),
    // hidden and empty by default.
    if (!sections.some((s: any) => s.sectionType === 'clients')) {
      const projects = sections.find((s: any) => s.sectionType === 'projects')
      const testimonials = sections.find((s: any) => s.sectionType === 'testimonials')
      const footer = sections.find((s: any) => s.sectionType === 'footer')
      const insertOrder = projects
        ? (projects.sectionOrder || 0) + 1
        : testimonials
          ? (testimonials.sectionOrder || 0)
          : footer
            ? (footer.sectionOrder || 0)
            : sections.reduce((max: number, s: any) => Math.max(max, s.sectionOrder || 0), 0) + 1

      sections = sections.map((s: any) =>
        (s.sectionOrder || 0) >= insertOrder ? { ...s, sectionOrder: (s.sectionOrder || 0) + 1 } : s,
      )
      sections.push({
        id: `new-clients-${Date.now()}`,
        sectionType: 'clients',
        sectionOrder: insertOrder,
        visible: false,
        content: {
          title: { en: 'Clients', ar: 'العملاء' },
          description: { en: '', ar: '' },
          showTitleUnderline: true,
          logoShape: 'circle',
          logoSize: 'md',
          grayscale: false,
          items: [],
        },
        settings: { isVisible: false },
      })
      migrated = true
    }

    if (!migrated) return initialProfile

    return {
      ...initialProfile,
      pages: [{
        ...initialProfile.pages[0],
        sections,
      }, ...initialProfile.pages.slice(1)],
    }
  })
  const [leftTab, setLeftTab] = useState<'sections' | 'pages'>('sections')
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null)
  const [selectedSectionType, setSelectedSectionType] = useState<string | null>(null)
  const [selectedExpBySection, setSelectedExpBySection] = useState<Record<string, string | null>>({})
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop')
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false)
  const [rightSheetOpen, setRightSheetOpen] = useState(false)
  // Desktop side panels collapse independently. Mobile continues to use the
  // existing slide-over drawer / bottom sheet controls.
  const [leftPanelCollapsed, setLeftPanelCollapsed] = useState(false)
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false)
  // Drag-resizable desktop panels. null = use the stylesheet default width.
  const [leftPanelW, setLeftPanelW] = useState<number | null>(null)
  const [rightPanelW, setRightPanelW] = useState<number | null>(null)
  useEffect(() => {
    try {
      const l = Number(window.localStorage.getItem('ph-builder-left-w'))
      const r = Number(window.localStorage.getItem('ph-builder-right-w'))
      if (l >= 140 && l <= 480) setLeftPanelW(l)
      if (r >= 280 && r <= 760) setRightPanelW(r)
    } catch { /* storage unavailable: defaults */ }
  }, [])
  const persistPanelW = useCallback((key: string, w: number | null) => {
    try {
      if (w == null) window.localStorage.removeItem(key)
      else window.localStorage.setItem(key, String(Math.round(w)))
    } catch { /* ignore */ }
  }, [])
  // Track the window width and shrink saved panel widths to fit: a width saved
  // on a large monitor must never crush the center preview on a smaller screen.
  // The stored value is kept so widening the window restores the saved width.
  const [builderWinW, setBuilderWinW] = useState(0)
  useEffect(() => {
    const onResize = () => setBuilderWinW(window.innerWidth)
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  const fitPanelW = useCallback((w: number | null, min: number, max: number, other: number) => {
    if (w == null || !builderWinW) return w
    const room = builderWinW - other - 360
    return Math.max(min, Math.min(Math.min(max, Math.max(min, room)), w))
  }, [builderWinW])
  const effLeftPanelW = fitPanelW(leftPanelW, 140, 480, rightPanelCollapsed ? 0 : (rightPanelW ?? 470))
  const effRightPanelW = fitPanelW(rightPanelW, 280, 760, leftPanelCollapsed ? 0 : (leftPanelW ?? 200))
  const [builderDarkMode, setBuilderDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    try {
      return window.localStorage.getItem(BUILDER_DARK_KEY) === '1'
    } catch {
      return false
    }
  })
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({})
  const isUploading = useCallback((key: string) => uploadProgress[key] !== undefined, [uploadProgress])
  const uploadPercent = useCallback((key: string) => uploadProgress[key] ?? 0, [uploadProgress])
  const [activePage, setActivePage] = useState<'home' | string>('home')
  const [creatingProjectPage, setCreatingProjectPage] = useState(false)
  // True on real phones (< 768px). Forces the mobile preview frame.
  const [isMobileViewport, setIsMobileViewport] = useState(false)
  // Mobile publish button feedback: idle → busy (spinner) → done (✓) → idle.
  const [publishState, setPublishState] = useState<
    'idle' | 'publishing' | 'unpublishing' | 'published' | 'unpublished'
  >('idle')
  const publishResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Right-panel scroll container: reset to top on section switch so the
  // section's first card (e.g. the Experience items list) is immediately visible.
  const rightPanelScrollRef = useRef<HTMLDivElement | null>(null)
  // Mobile bottom-bar "Save Changes" feedback: idle → saving → saved → idle.
  const [mobileSaveState, setMobileSaveState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const saveResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [savedSnapshot, setSavedSnapshot] = useState(() => getProfileSnapshot(profile))
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  // Version conflict (another tab saved first): blocks saves until the
  // user picks Reload or Overwrite in the modal (Sprint F4).
  const [conflict, setConflict] = useState<{ serverVersion: number } | null>(null)
  // Template picker (Pro feature): open/close + preview-only override. The
  // override state never persists anything by itself; Apply runs the save.
  const [templateModalOpen, setTemplateModalOpen] = useState(false)
  const [previewTemplateId, setPreviewTemplateId] = useState<TemplateId | null>(null)
  const [applyingTemplate, setApplyingTemplate] = useState(false)
  // Development-only mirror of ProjectManager's selected card. Never populated
  // in production (see CARD_DIAGNOSTICS_ENABLED).
  const [diagnosticCard, setDiagnosticCard] = useState<any | null>(null)
  // Server-created project rows replace their temporary client ids on save.
  // Keep the mapping so an open card editor can follow the real row.
  const [projectIdAliases, setProjectIdAliases] = useState<Record<string, string>>({})
  const backoffRef = useRef(0)
  // Local Builder history (undo/redo). Bounded to keep memory predictable.
  const historyRef = useRef<any[]>([])
  const futureRef = useRef<any[]>([])

  // Builder dark mode is scoped to the builder wrapper (`dark` class +
  // `[data-theme]` on `.builder-root`, which sets all CSS vars and enables the
  // Tailwind `dark:` variant for its subtree). It is NOT written to <html>, so
  // it can never leak into other routes or fight next-themes. The preference
  // is persisted so it survives reloads.
  useEffect(() => {
    try {
      window.localStorage.setItem(BUILDER_DARK_KEY, builderDarkMode ? '1' : '0')
    } catch {
      // storage unavailable — ignore
    }
  }, [builderDarkMode])

  useEffect(() => {
    return () => {
      if (publishResetTimer.current) clearTimeout(publishResetTimer.current)
      if (saveResetTimer.current) clearTimeout(saveResetTimer.current)
    }
  }, [])

  // Mobile navigation drawer / editor sheet: Escape closes the open surface.
  // Desktop side-panel collapse stays on its separate, persistent controls.
  useEffect(() => {
    if (!leftDrawerOpen && !rightSheetOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setLeftDrawerOpen(false)
      setRightSheetOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [leftDrawerOpen, rightSheetOpen])

  // Section switch resets the right panel scroll so the section's top card
  // (e.g. the Experience items list) is immediately visible without scrolling.
  useEffect(() => {
    if (rightPanelScrollRef.current) rightPanelScrollRef.current.scrollTop = 0
  }, [selectedSectionId, selectedSectionType])

  // On a real phone the device switcher is hidden, so the phone frame is
  // always used there regardless of the desktop/mobile toggle.
  useEffect(() => {
    const check = () => {
      const mobile = window.innerWidth < 768
      setIsMobileViewport(mobile)
      // A phone drawer/sheet must not survive a resize to desktop and reappear
      // later; the desktop asides have their own collapse controls.
      if (!mobile) {
        setLeftDrawerOpen(false)
        setRightSheetOpen(false)
      }
    }
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  // Serialize once per profile change (not once per render): this is the only
  // place the full snapshot is computed, and both dirty-checking and the
  // draft autosave reuse it.
  const currentSnapshot = useMemo(() => getProfileSnapshot(profile), [profile])
  const isDirty = currentSnapshot !== savedSnapshot

  // ---- Local draft autosave (Phase 2) -------------------------------------
  // Draft lives ONLY in localStorage (per profile) and is cleared on every
  // successful server save; nothing here touches the network.
  const draftKey = profile?.id ? `${BUILDER_DRAFT_PREFIX}${profile.id}` : null
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null)
  const draftRestoredRef = useRef(false)

  // Restore a pending local draft once on mount (only if it differs from the
  // server snapshot, so a clean reload never re-applies anything).
  // LocalStorage is unavailable during SSR, so this client-only restore cannot
  // be derived during render without a hydration mismatch — hence the setState
  // here (the one legitimate case the compiler rule does not cover).
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (draftRestoredRef.current || !draftKey) return
    draftRestoredRef.current = true
    // Shared-device privacy: drop any draft belonging to a different account.
    try {
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const k = window.localStorage.key(i)
        if (k && k.startsWith(BUILDER_DRAFT_PREFIX) && k !== draftKey) {
          window.localStorage.removeItem(k)
        }
      }
    } catch {
      /* ignore */
    }
    try {
      const raw = window.localStorage.getItem(draftKey)
      if (!raw) return
      const parsed = JSON.parse(raw) as { snapshot?: string; ts?: number }
      if (!parsed?.snapshot || typeof parsed.snapshot !== 'string') {
        window.localStorage.removeItem(draftKey)
        return
      }
      if (parsed.snapshot === getProfileSnapshot(profile)) {
        window.localStorage.removeItem(draftKey)
        return
      }
      const d = JSON.parse(parsed.snapshot)
      setProfile((p: any) => ({
        ...p,
        avatarUrl: d.avatarUrl ?? p.avatarUrl,
        appearance: d.appearance ?? p.appearance,
        localized: d.localized ?? p.localized,
        contactLinks: d.contactLinks ?? p.contactLinks,
        pages: p.pages?.length
          ? [{ ...p.pages[0], sections: d.sections ?? p.pages[0]?.sections }, ...p.pages.slice(1)]
          : p.pages,
        projectPages: d.projectPages ?? p.projectPages,
      }))
      setDraftSavedAt(typeof parsed.ts === 'number' ? parsed.ts : Date.now())
      toast('info', t('toasts.draftRestored'))
    } catch {
      try {
        window.localStorage.removeItem(draftKey)
      } catch {
        /* ignore */
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  /* eslint-enable react-hooks/set-state-in-effect */

  // Debounced autosave of the dirty snapshot to localStorage.
  useEffect(() => {
    if (!draftKey || !isDirty) return
    const t = setTimeout(() => {
      try {
        window.localStorage.setItem(
          draftKey,
          JSON.stringify({ snapshot: currentSnapshot, ts: Date.now() }),
        )
        setDraftSavedAt(Date.now())
      } catch {
        /* storage full/unavailable — ignore */
      }
    }, 2500)
    return () => clearTimeout(t)
  }, [currentSnapshot, isDirty, draftKey])

  const handleInlineEdit = useCallback((path: string, value: string) => {
    setProfile((prev: any) => {
      const lang = getPortfolioLang(prev?.appearance || {}) === 'ar' ? 'ar' : 'en'
      return applyInlineEdit(prev, path, value, lang)
    })
  }, [])

  const handleSaveChanges = async (forceVersion?: number, stateOverride?: any, opts?: { quiet?: boolean }): Promise<boolean> => {
    const quiet = opts?.quiet === true
    if (saveStatus === 'saving') return false

    // Optional snapshot override: the template Apply flow must save a state
    // that already carries the new template key (a bare setProfile would
    // still be the previous closure value here). The override contains the
    // caller's current profile state — no server behavior changes either way.
    const src = stateOverride ?? profile

    // Inline editor validation: a save is blocked (with the same message the
    // item shows inline) while any experience range is inverted or an
    // education card has no title.
    for (const section of src.pages?.[0]?.sections || []) {
      if (section.sectionType === 'experience') {
        for (const item of section.content?.items || []) {
          const problem = experienceDateError(item, locale)
          if (problem) {
            if (!quiet) toast('error', problem)
            return false
          }
        }
      }
      if (section.sectionType === 'education') {
        for (const item of section.content?.items || []) {
          if (!pickLang(item.title, 'en') && !pickLang(item.title, 'ar')) {
            if (!quiet) toast('error', t('validation.educationTitleRequired'))
            return false
          }
        }
      }
    }

    setSaveStatus('saving')
    try {
      const res = await updatePortfolio({
        id: src.id,
        username: src.username,
        avatarUrl: src.avatarUrl,
        appearance: src.appearance,
        localized: src.localized,
        contactLinks: src.contactLinks,
        sections: src.pages[0]?.sections,
        projects: ensureValidProjectItemTypes(src.projectPages),
        expectedVersion: forceVersion ?? src.version,
      })
      if (res.success) {
        // Capture the latest client state without changing it before merging
        // server-owned metadata, so edits typed while the request was in
        // flight cannot be clobbered by the snapshot sent.
        let latestProfile = src
        flushSync(() => {
          setProfile((prev: any) => {
            latestProfile = prev
            return prev
          })
        })
        const hadConcurrentEdits = latestProfile !== src

        // Server state authority applies to the snapshot we sent. Only clear
        // the local draft when no client edits arrived during the request;
        // otherwise keep the backup for the user's still-unsaved changes.
        if (draftKey && !hadConcurrentEdits) {
          try {
            window.localStorage.removeItem(draftKey)
          } catch {
            /* storage full/unavailable — ignore */
          }
        }
        setDraftSavedAt(null)
        let nextProfile = latestProfile
        let savedProfile = src
        if (typeof (res as any).version === 'number') {
          nextProfile = { ...nextProfile, version: (res as any).version }
          savedProfile = { ...savedProfile, version: (res as any).version }
          setProfile(nextProfile)
        }
        if ((res as any).savedProjects && (res as any).savedProjects.length > 0) {
          const applyProjectRemaps = (pages: any[]) =>
            (res as any).savedProjects.reduce(
              (list: any[], sp: any) =>
                list.map((page: any) =>
                  page.id === sp.tempId || page.id === sp.id
                    ? {
                        ...page,
                        id: sp.id,
                        slug: sp.slug,
                        title: sp.title || page.title,
                      }
                    : (sp.tempId &&
                      (page.linkedPageSlug === sp.tempId ||
                        page.linkedPageSlug === `project-${sp.tempId}`))
                    ? { ...page, linkedPageSlug: sp.slug }
                    : page,
                ),
              [...(pages || [])],
            )

          nextProfile = {
            ...nextProfile,
            projectPages: applyProjectRemaps(latestProfile.projectPages),
          }
          savedProfile = {
            ...savedProfile,
            projectPages: applyProjectRemaps(src.projectPages),
          }
          setProfile(nextProfile)

          setProjectIdAliases((prev) => {
            const next = { ...prev }
            for (const sp of (res as any).savedProjects as any[]) {
              if (sp?.tempId && sp?.id) next[sp.tempId] = sp.id
            }
            return next
          })

          setActivePage((curr) => {
            const matched = (res as any).savedProjects.find((sp: any) => sp.tempId === curr)
            return matched ? matched.id : curr
          })
        }
        if ((res as any).savedSections && (res as any).savedSections.length > 0) {
          const byTemp = new Map((res as any).savedSections.map((s: any) => [s.tempId, s.id]))
          const remap = (sections: any[]) =>
            (sections || []).map((sec: any) =>
              sec.id && byTemp.has(sec.id) ? { ...sec, id: byTemp.get(sec.id) } : sec,
            )
          nextProfile = {
            ...nextProfile,
            pages: (nextProfile.pages || []).map((pg: any, i: number) =>
              i === 0 ? { ...pg, sections: remap(pg.sections) } : pg,
            ),
          }
          savedProfile = {
            ...savedProfile,
            pages: (savedProfile.pages || []).map((pg: any, i: number) =>
              i === 0 ? { ...pg, sections: remap(pg.sections) } : pg,
            ),
          }
          // Keep the editor open on a section that was just created server-side
          // (its temp `new-…` id was replaced with the real row id).
          setSelectedSectionId((curr) =>
            curr && byTemp.has(curr) ? (byTemp.get(curr) as string) : curr,
          )
          setProfile(nextProfile)
        }
        // Track the snapshot that actually committed to the database. If the
        // user edited during the request, `savedProfile` does not include those
        // edits, so isDirty remains true and the draft is preserved above.
        setSavedSnapshot(getProfileSnapshot(savedProfile))
        setSaveStatus('saved')
        backoffRef.current = 0
        if (!quiet) toast('success', t('toasts.saved'))
        return true
      } else if ((res as any).conflict) {
        setSaveStatus('error')
        setConflict({ serverVersion: (res as any).currentVersion ?? src.version })
        return false
      } else {
        setSaveStatus('error')
        if (!quiet) toast('error', getFriendlyErrorMessage((res as any)?.code ?? res.error ?? 'SAVE_FAILED', locale))
        return false
      }
    } catch (err: any) {
      console.error('Failed to save changes', err)
      setSaveStatus('error')
      if (!quiet) toast('error', getFriendlyErrorMessage('NETWORK_ERROR', locale))
      return false
    }
  }

  // Server autosave: persist every 60s while there are unsaved changes,
  // quietly (no toasts). Manual Save stays the primary path; a save already
  // in flight simply skips the tick (handleSaveChanges guards 'saving').
  const autosaveRef = useRef<{ dirty: boolean; save: typeof handleSaveChanges }>({
    dirty: false,
    save: handleSaveChanges,
  })
  autosaveRef.current.dirty = isDirty
  autosaveRef.current.save = handleSaveChanges
  useEffect(() => {
    const id = window.setInterval(() => {
      if (autosaveRef.current.dirty) {
        void autosaveRef.current.save(undefined, undefined, { quiet: true })
      }
    }, 60000)
    return () => window.clearInterval(id)
  }, [])

  // Apply a template (Pro feature). Saves ONLY the `appearance.template` key:
  // the payload above is the caller's own current state, so sections,
  // projects, appearance colors and typography all travel unchanged. The
  // server-side entitlement guard in updatePortfolio is authoritative — if a
  // Free plan sneaks past the UI, this returns PRO_TEMPLATE_REQUIRED and no
  // write happens (the previous template and every other field stay intact).
  const handleApplyTemplate = async (templateId: TemplateId): Promise<boolean> => {
    if (applyingTemplate || saveStatus === 'saving') return false
    setApplyingTemplate(true)
    try {
      const updated = { ...profile, appearance: { ...(profile.appearance || {}), template: templateId } }
      const ok = await handleSaveChanges(profile.version, updated)
      if (ok) {
        // `handleSaveChanges` reconciles against the latest state (which may
        // still carry the old template). Apply the chosen template locally so
        // the embedded preview switches immediately after Apply.
        setProfile((p: any) => ({
          ...p,
          appearance: { ...(p.appearance || {}), template: templateId },
        }))
        // The saved snapshot now includes the template key — clear the
        // preview-only override so the preview reflects the SAVED state.
        setPreviewTemplateId(null)
        setTemplateModalOpen(false)
      }
      return ok
    } finally {
      setApplyingTemplate(false)
    }
  }

  const handlePublish = async () => {
    if (saveStatus === 'saving' || publishState === 'publishing' || publishState === 'unpublishing') return
    if (publishResetTimer.current) {
      clearTimeout(publishResetTimer.current)
      publishResetTimer.current = null
    }
    const resetSoon = () => {
      publishResetTimer.current = setTimeout(() => setPublishState('idle'), 3000)
    }
    if (profile.status === 'PUBLISHED') {
      setPublishState('unpublishing')
      const res = await unpublishProfile()
      if (res.success) {
        setProfile((p: any) => ({ ...p, status: 'DRAFT', version: (res as any).version ?? p.version }))
        toast('success', t('toasts.unpublished'))
        setPublishState('unpublished')
        resetSoon()
      } else {
        toast('error', getFriendlyErrorMessage((res as any)?.code ?? (res as any).error ?? 'UNPUBLISH_FAILED', locale))
        setPublishState('idle')
      }
      return
    }
    {
      const homeSections: any[] = profile.pages?.[0]?.sections || []
      const about = homeSections.find((s: any) => s.sectionType === 'about')
      const aboutText = [about?.content?.biography?.en, about?.content?.biography?.ar, about?.content?.text?.en, about?.content?.text?.ar]
        .some((v: any) => typeof v === 'string' && v.trim().length > 0)
      const hasProjects = (profile.projectPages || []).length > 0
      if (!aboutText && !hasProjects) {
        const msg = locale === 'ar'
          ? 'البورتفوليو لسه فاضي: مفيش نبذة عنك ولا مشاريع. الزائر هيشوف أقسام فاضية. تنشر برضه؟'
          : 'Your portfolio is still empty: no About text and no projects. Visitors will see empty sections. Publish anyway?'
        if (typeof window !== 'undefined' && !window.confirm(msg)) return
      }
    }
    setPublishState('publishing')
    const saved = await handleSaveChanges()
    if (!saved) {
      setPublishState('idle')
      return
    }
    const res = await publishProfile()
    if (res.success) {
      setProfile((p: any) => ({ ...p, status: 'PUBLISHED', version: (res as any).version ?? p.version }))
      {
        let liveUrl = ''
        try { liveUrl = `${new URL(getAppUrl()).host}/u/${profile.username}` } catch { /* keep plain toast */ }
        toast('success', liveUrl ? `${t('toasts.published')} ${liveUrl}` : t('toasts.published'))
      }
      setPublishState('published')
      resetSoon()
    } else {
      toast('error', getFriendlyErrorMessage((res as any)?.code ?? (res as any).error ?? 'PUBLISH_FAILED', locale))
      setPublishState('idle')
    }
  }

  // Mobile bottom bar "Go Live": opens the public portfolio in a new tab, but
  // only once it has been published (same destination as the desktop
  // "View Live" link).
  const handleGoLive = () => {
    if (profile.status !== 'PUBLISHED' || !profile.username) {
      toast('warning', t('toasts.publishNotReady'))
      return
    }
    setLeftDrawerOpen(false)
    setRightSheetOpen(false)
    window.open(`/u/${profile.username}`, '_blank', 'noopener,noreferrer')
  }

  // Mobile bottom-bar "Save Changes": same action as the header save, with
  // local spinner + a 2s "Saved ✓" confirmation.
  const handleMobileSave = async () => {
    if (mobileSaveState === 'saving') return
    if (saveResetTimer.current) {
      clearTimeout(saveResetTimer.current)
      saveResetTimer.current = null
    }
    setMobileSaveState('saving')
    const ok = await handleSaveChanges()
    if (!ok) {
      setMobileSaveState('idle')
      return
    }
    setMobileSaveState('saved')
    saveResetTimer.current = setTimeout(() => setMobileSaveState('idle'), 2000)
  }

  // Conflict resolution (Sprint F4): Reload discards local edits for the
  // server version; Overwrite re-saves local edits on top of it.
  const handleConflictReload = async () => {
    setConflict(null)
    setSaveStatus('saving')
    try {
      const fresh = await getOrCreateProfile()
      setProfile(fresh)
      setSavedSnapshot(getProfileSnapshot(fresh))
      backoffRef.current = 0
      setSaveStatus('saved')
      toast('success', t('toasts.reloaded'))
    } catch (err: any) {
      console.error('Failed to reload profile', err)
      setSaveStatus('error')
      toast('error', getFriendlyErrorMessage('RELOAD_FAILED', locale))
    }
  }

  const handleConflictOverwrite = async () => {
    if (!conflict) return
    const serverVersion = conflict.serverVersion
    setProfile((p: any) => ({ ...p, version: serverVersion }))
    setConflict(null)
    await handleSaveChanges(serverVersion)
  }

  // CV import applies only field-scoped changes server-side. Reload the
  // authoritative profile afterwards so the builder's version and snapshot
  // match the committed row.
  const handleCvApplied = async () => {
    const fresh = await getOrCreateProfile()
    setProfile(fresh)
    setSavedSnapshot(getProfileSnapshot(fresh))
    backoffRef.current = 0
    setSaveStatus('saved')
  }

  const openCvImport = () => {
    if (isFreePlan) {
      showLockedToast()
      return
    }
    if (isDirty || saveStatus === 'saving') {
      toast('warning', t('cv.saveFirst'))
      return
    }
    setCvImportOpen(true)
  }

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!isDirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [isDirty])

  // State updater with a bounded local undo/redo history. Network responses
  // and conflict reloads set profile directly and intentionally do not become
  // undo steps.
  const updateProfile = (updater: (prev: any) => any) => {
    setProfile((prev: any) => {
      const next = updater(prev)
      if (next !== prev) {
        historyRef.current = [...historyRef.current.slice(-49), prev]
        futureRef.current = []
      }
      return next
    })
  }

  const handleUndo = () => {
    const previous = historyRef.current.pop()
    if (previous === undefined) return
    futureRef.current = [...futureRef.current.slice(-49), profile]
    setProfile(previous)
  }

  const handleRedo = () => {
    const next = futureRef.current.pop()
    if (next === undefined) return
    historyRef.current = [...historyRef.current.slice(-49), profile]
    setProfile(next)
  }

  // Shared image upload: one keyed progress value drives the button spinner,
  // the percentage label, and the overlay on the image preview. Every outcome
  // is surfaced as a toast.
  const uploadImage = useCallback(
    async (key: string, file: File | undefined, apply: (url: string) => void) => {
      if (!file) return
      setUploadProgress((prev) => ({ ...prev, [key]: 0 }))
      try {
        const result = await uploadToCloudinary(file, (percent) => {
          setUploadProgress((prev) => (prev[key] === percent ? prev : { ...prev, [key]: percent }))
        })
        apply(result.url)
        toast('success', locale === 'ar' ? 'تم رفع الصورة بنجاح' : 'Image uploaded successfully')
      } catch (err) {
        console.error(err)
        toast('error', t('media.uploadFailed'))
      } finally {
        setUploadProgress((prev) => {
          if (!(key in prev)) return prev
          const next = { ...prev }
          delete next[key]
          return next
        })
      }
    },
    [locale, t, toast],
  )

  const uploadProjectItemFile = useCallback(
    async (ppId: string, itemId: string, file: File | undefined) => {
      if (!file) return
      const key = `project-item-file-${ppId}-${itemId}`
      setUploadProgress((prev) => ({ ...prev, [key]: 0 }))
      try {
        const result = await uploadToR2(file, 'public', 'document', (percent) => {
          setUploadProgress((prev) => (prev[key] === percent ? prev : { ...prev, [key]: percent }))
        })
        updateProfile((p: any) => {
          const newPages = [...(p.projectPages || [])]
          const pageIdx = newPages.findIndex((pg: any) => pg.id === ppId)
          if (pageIdx === -1) return p
          const page = newPages[pageIdx]
          const newItems = [...(page.items || [])]
          const itemIdx = newItems.findIndex((it: any) => it.id === itemId)
          if (itemIdx === -1) return p
          newItems[itemIdx] = {
            ...newItems[itemIdx],
            // Stable MediaFile reference; the viewer resolves a fresh signed URL.
            externalUrl: `/api/files/r2/${result.id}`,
          }
          // Persist attachment metadata in the page content JSON so it survives reload.
          const content = { ...(page.content || {}) }
          const cards = Array.isArray(content.itemCards) ? content.itemCards.slice() : []
          while (cards.length <= itemIdx) cards.push({})
          cards[itemIdx] = { ...(cards[itemIdx] || {}), attachmentName: file.name, attachmentType: result.mimeType, attachmentSize: result.size, attachmentId: result.id }
          content.itemCards = cards
          newPages[pageIdx] = { ...page, items: newItems, content }
          return { ...p, projectPages: newPages }
        })
        toast('success', locale === 'ar' ? 'تم رفع الملف بنجاح' : 'File uploaded successfully')
      } catch (err) {
        console.error(err)
        toast('error', t('media.uploadFailed'))
      } finally {
        setUploadProgress((prev) => {
          if (!(key in prev)) return prev
          const next = { ...prev }
          delete next[key]
          return next
        })
      }
    },
    [locale, t, toast, updateProfile],
  )

  const uploadProjectItemVideo = useCallback(
    async (ppId: string, itemId: string, file: File | undefined) => {
      if (!file) return
      const allowed = ['video/mp4', 'video/webm']
      if (!allowed.includes(file.type)) {
        toast('error', locale === 'ar' ? 'صيغة الفيديو غير مدعومة. استخدم MP4 أو WEBM.' : 'Unsupported video format. Use MP4 or WEBM.')
        return
      }
      if (file.size > 52_428_800) {
        toast('error', locale === 'ar' ? 'الحد الأقصى لحجم الفيديو هو 50 ميجابايت.' : 'Maximum video size is 50 MB.')
        return
      }
      const key = `project-item-video-${ppId}-${itemId}`
      setUploadProgress((prev) => ({ ...prev, [key]: 0 }))
      try {
        const result = await uploadToR2(file, 'public', 'video', (percent) => {
          setUploadProgress((prev) => (prev[key] === percent ? prev : { ...prev, [key]: percent }))
        })
        updateProfile((p: any) => {
          const newPages = [...(p.projectPages || [])]
          const pageIdx = newPages.findIndex((pg: any) => pg.id === ppId)
          if (pageIdx === -1) return p
          const page = newPages[pageIdx]
          const newItems = [...(page.items || [])]
          const itemIdx = newItems.findIndex((it: any) => it.id === itemId)
          if (itemIdx === -1) return p
          // Use the inline content route (Range + inline disposition) for playback.
          const content = { ...(page.content || {}) }
          const cards = Array.isArray(content.itemCards) ? content.itemCards.slice() : []
          while (cards.length <= itemIdx) cards.push({})
          cards[itemIdx] = {
            ...(cards[itemIdx] || {}),
            videoName: file.name,
            videoType: result.mimeType,
            videoSize: result.size,
            videoId: result.id,
            videoUrl: `/api/files/r2/${result.id}/content`,
          }
          content.itemCards = cards
          newPages[pageIdx] = { ...page, items: newItems, content }
          return { ...p, projectPages: newPages }
        })
        toast('success', locale === 'ar' ? 'تم رفع الفيديو بنجاح' : 'Video uploaded successfully')
      } catch (err) {
        console.error(err)
        toast('error', t('media.uploadFailed'))
      } finally {
        setUploadProgress((prev) => {
          if (!(key in prev)) return prev
          const next = { ...prev }
          delete next[key]
          return next
        })
      }
    },
    [locale, t, toast, updateProfile],
  )

  // Theme toggle from inside the live preview canvas: persists the choice to
  // the owner's saved `appearance.colorMode` (survives reload). Stable
  // identity so the memoized preview is not invalidated by unrelated builder
  // state changes.
  const handlePreviewThemeChange = useCallback((mode: 'light' | 'dark') => {
    setProfile((p: any) => ({
      ...p,
      appearance: { ...p.appearance, colorMode: mode },
    }))
  }, [setProfile])

  // Sections from profile, sorted for display.
  const sections = useMemo(() => {
    return [...(profile.pages?.[0]?.sections || [])]
      .sort((a, b) => a.sectionOrder - b.sectionOrder)
  }, [profile.pages])

  const selectedSection = useMemo(() => {
    if (!selectedSectionId) return null
    return sections.find((s: any) => s.id === selectedSectionId) || null
  }, [sections, selectedSectionId])

  // Builder preview profile: FREE users never see locked sections in the
  // preview — they are stripped from the data before render (not CSS-hidden).
  const previewProfile = useMemo(() => {
    if (!isFreePlan) return profile
    return stripLockedSectionsForFree(profile)
  }, [profile, isFreePlan])

  // Deferred rendering is React's transition-backed mechanism: the form and
  // sidebar stay urgent while the (very large) template re-renders at lower
  // priority. On top of that, the preview profile is trailing-debounced: the
  // template only re-renders after a 700ms typing pause, so typing never
  // flickers the preview (and HTML-template iframes never reload mid-word).
  const deferredPreviewProfile = useDeferredValue(previewProfile)
  const [stablePreviewProfile, setStablePreviewProfile] = useState(deferredPreviewProfile)
  useEffect(() => {
    const t = window.setTimeout(() => setStablePreviewProfile(deferredPreviewProfile), 700)
    return () => window.clearTimeout(t)
  }, [deferredPreviewProfile])

  // Click on a section in the left panel
  const handleSelectSection = (section: any) => {
    setSelectedSectionId(section.id)
    setSelectedSectionType(section.sectionType)
    // Scroll preview to section element
    const targetId =
      section.sectionType === 'footer'
        ? 'contact'
        : section.sectionType === 'contact'
          ? 'contact-info'
          : section.sectionType === 'custom'
            ? `custom-${section.id}`
            : section.sectionType
    const el = document.getElementById(targetId)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    // On mobile, auto-open the right sheet to edit properties
    if (window.innerWidth < 768) {
      setLeftDrawerOpen(false)
      setRightSheetOpen(true)
    }
  }

  // Section visibility toggle
  const toggleSectionVisibility = (sectionId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    updateProfile((p: any) => {
      const newPages = [...(p.pages || [])]
      if (!newPages[0]) return p
      // Write BOTH representations (top-level `visible` + `settings.isVisible`)
      // through the shared helper so every reader agrees on the state.
      const currentSections = newPages[0].sections || []
      const newSections = currentSections.map((s: any) =>
        s.id === sectionId || s.sectionType === sectionId
          ? withSectionVisibility(s, !isSectionVisible(s))
          : s
      )

      newPages[0] = {
        ...newPages[0],
        sections: newSections,
      }
      return { ...p, pages: newPages }
    })
  }

  // DND sensors and drag end handler for section reordering
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = sections.findIndex((s: any) => s.id === active.id)
    const newIndex = sections.findIndex((s: any) => s.id === over.id)
    if (oldIndex === -1 || newIndex === -1) return

    const reordered = arrayMove(sections, oldIndex, newIndex)
    reordered.forEach((s: any, i: number) => {
      s.sectionOrder = i + 1
    })

    updateProfile((p: any) => {
      const newPages = [...(p.pages || [])]
      if (newPages[0]) {
        newPages[0] = {
          ...newPages[0],
          sections: reordered,
        }
      }
      return { ...p, pages: newPages }
    })
  }

  const addBaseSection = (sectionType: 'contact' | 'gallery' | 'files') => {
    if (isFreePlan) {
      showLockedToast()
      return
    }
    const newId = randomBuilderId(sectionType)
    const labels: Record<typeof sectionType, { en: string; ar: string }> = {
      contact: { en: 'Contact', ar: 'تواصل' },
      gallery: { en: 'Gallery', ar: 'معرض الصور' },
      files: { en: 'Files', ar: 'ملفات' },
    }
    const insertOrder = (() => {
      const footer = sections.find((s: any) => s.sectionType === 'footer')
      if (footer) return footer.sectionOrder || 0
      return sections.reduce((max: number, s: any) => Math.max(max, s.sectionOrder || 0), 0) + 1
    })()
    const content = {
      title: { en: labels[sectionType].en, ar: labels[sectionType].ar },
      ...(sectionType === 'contact' ? { links: [] } : { items: [] }),
    }
    updateProfile((p: any) => {
      const pages = [...(p.pages || [])]
      const page = pages[0]
      if (!page) return p
      const shifted = (page.sections || []).map((s: any) =>
        (s.sectionOrder || 0) >= insertOrder ? { ...s, sectionOrder: (s.sectionOrder || 0) + 1 } : s,
      )
      pages[0] = {
        ...page,
        sections: [
          ...shifted,
          {
            id: newId,
            sectionType,
            sectionOrder: insertOrder,
            content,
            settings: { isVisible: true },
          },
        ],
      }
      return { ...p, pages }
    })
    setSelectedSectionId(newId)
    setSelectedSectionType(sectionType)
  }

  // "+ Add Section" creates a Custom Section only. Base sections such as
  // Education are seeded automatically and cannot be added here.
  const addCustomSection = () => {
    const newId = randomBuilderId('custom')
    const insertOrder = (() => {
      const footer = sections.find((s: any) => s.sectionType === 'footer')
      if (footer) return footer.sectionOrder || 0
      return sections.reduce((max: number, s: any) => Math.max(max, s.sectionOrder || 0), 0) + 1
    })()
    const content = {
      title: { en: 'Custom Section', ar: 'قسم حر' },
      description: { en: '', ar: '' },
      showTitleUnderline: true,
      cards: [],
    }

    updateProfile((p: any) => {
      const pages = [...(p.pages || [])]
      const page = pages[0]
      if (!page) return p
      const current = page.sections || []
      const shifted = current.map((s: any) =>
        (s.sectionOrder || 0) >= insertOrder ? { ...s, sectionOrder: (s.sectionOrder || 0) + 1 } : s,
      )
      pages[0] = {
        ...page,
        sections: [
          ...shifted,
          {
            id: newId,
            sectionType: 'custom',
            sectionOrder: insertOrder,
            content,
            settings: { isVisible: true },
          },
        ],
      }
      return { ...p, pages }
    })
    setSelectedSectionId(newId)
    setSelectedSectionType('custom')
  }

  // Deep-copy a custom section (cards get fresh ids) and insert it directly
  // after the original.
  const duplicateCustomSection = (section: any) => {
    const content = section.content || {}
    const cards = Array.isArray(content.cards)
      ? content.cards.map((card: any) => ({ ...deepClone(card), id: localBuilderId('card') }))
      : undefined
    const duplicate = {
      ...deepClone(section),
      id: randomBuilderId('custom'),
      sectionOrder: (section.sectionOrder || 0) + 1,
      content: {
        ...deepClone(content),
        title: copyTitle(content.title, locale),
        ...(cards ? { cards } : {}),
      },
      settings: { ...deepClone(section.settings || {}), isVisible: true },
    }
    updateProfile((p: any) => {
      const pages = [...(p.pages || [])]
      const page = pages[0]
      if (!page) return p
      const current = page.sections || []
      const shifted = current.map((s: any) =>
        (s.sectionOrder || 0) >= duplicate.sectionOrder
          ? { ...s, sectionOrder: (s.sectionOrder || 0) + 1 }
          : s,
      )
      pages[0] = { ...page, sections: [...shifted, duplicate] }
      return { ...p, pages }
    })
    setSelectedSectionId(duplicate.id)
    setSelectedSectionType('custom')
  }

  const deleteManagedSection = async (section: any) => {
    const ok = await confirm({
      title: t('confirm.deleteSectionTitle'),
      message: t('confirm.deleteSectionMessage'),
      confirmLabel: t('confirm.confirm'),
      cancelLabel: t('confirm.cancel'),
      destructive: true,
    })
    if (!ok) return
    const sectionId = section.id
    if (typeof sectionId === 'string' && !sectionId.startsWith('new-')) {
      const result = await deletePortfolioSection(sectionId)
      if (!result.success) {
        toast('error', getFriendlyErrorMessage((result as any)?.error ?? 'SAVE_FAILED', locale))
        return
      }
    }
    updateProfile((p: any) => {
      const pages = [...(p.pages || [])]
      const page = pages[0]
      if (!page) return p
      const remaining = (page.sections || []).filter((s: any) => s.id !== sectionId)
        .map((s: any, index: number) => ({ ...s, sectionOrder: index + 1 }))
      pages[0] = { ...page, sections: remaining }
      return { ...p, pages }
    })
    if (selectedSectionId === sectionId) {
      setSelectedSectionId(null)
      setSelectedSectionType(null)
    }
    toast('info', t('toasts.sectionDeleted'))
  }

  // Section content updater
  const updateSectionContent = (sectionId: string, field: string, lang: 'en' | 'ar', value: any) => {
    updateProfile((p: any) => {
      const newPages = [...(p.pages || [])]
      if (!newPages[0]) return p
      const newSections = (newPages[0].sections || []).map((s: any) => {
        if (s.id === sectionId) {
          const content = s.content || {}
          const newContent = {
            ...content,
            [field]: { ...(content[field] || {}), [lang]: value }
          }
          if (field === 'biography') {
            newContent.text = { ...(content.text || {}), [lang]: value }
          }
          return {
            ...s,
            content: newContent
          }
        }
        return s
      })
      newPages[0].sections = newSections
      return { ...p, pages: newPages }
    })
  }

  const updateSectionContentRaw = (sectionId: string, field: string, value: any) => {
    updateProfile((p: any) => {
      const newPages = [...(p.pages || [])]
      if (!newPages[0]) return p
      const newSections = (newPages[0].sections || []).map((s: any) => {
        if (s.id === sectionId) {
          return { ...s, content: { ...(s.content || {}), [field]: value } }
        }
        return s
      })
      newPages[0].sections = newSections
      return { ...p, pages: newPages }
    })
  }

  // Destructive removals are reversible via the toast's Undo action: the
  // exact removed value is re-inserted at its old index if it is still absent.
  const removeSectionArrayItem = (sectionId: string, field: string, items: any[], index: number) => {
    const removed = items[index]
    updateSectionContentRaw(sectionId, field, items.filter((_: any, i: number) => i !== index))
    if (removed === undefined) return
    const same = (a: any, b: any) => (a?.id && b?.id ? a.id === b.id : a === b)
    toast('info', t('toasts.itemRemoved'), {
      label: t('common.undo'),
      onClick: () => {
        updateProfile((p: any) => {
          const pages = [...(p.pages || [])]
          const page = pages[0]
          if (!page) return p
          const sections = (page.sections || []).map((s: any) => {
            if (s.id !== sectionId) return s
            const current = [...(s.content?.[field] || [])]
            if (!current.some((it: any) => same(it, removed))) {
              current.splice(Math.max(0, Math.min(index, current.length)), 0, removed)
            }
            return { ...s, content: { ...(s.content || {}), [field]: current } }
          })
          pages[0] = { ...page, sections }
          return { ...p, pages }
        })
      },
    })
  }

  // Project page handlers
  const projectPages = useMemo(() => {
    return [...(profile.projectPages || [])].sort((a, b) => a.sortOrder - b.sortOrder)
  }, [profile.projectPages])

  const editingProjectPage = useMemo(() => {
    if (activePage === 'home') return null
    return projectPages.find((p: any) => p.id === activePage) || null
  }, [projectPages, activePage])

  // Slugs referenced by some project card (page-level linkType='page' or a
  // page_link item). A page no card points at is "unlinked": it stays
  // editable here but is hidden from public navigation until linked.
  // A real persisted page may legitimately have a slug beginning with `new-`
  // (the server creates `new-project-page` from the default title), so prefer
  // the actual page list before applying the temporary-id prefix guard.
  const knownProjectSlugs = useMemo(
    () =>
      new Set(
        (profile.projectPages || [])
          .map((page: any) => (typeof page?.slug === 'string' ? page.slug : ''))
          .filter(Boolean),
      ),
    [profile.projectPages],
  )
  const isRealSlug = useCallback(
    (s: any) =>
      typeof s === 'string' &&
      s !== '' &&
      (knownProjectSlugs.has(s) || (!s.startsWith('new-') && !s.startsWith('project-new-'))),
    [knownProjectSlugs],
  )
  const linkedPageSlugs = useMemo(() => {
    const refs = new Set<string>()
    for (const pg of profile.projectPages || []) {
      // Only card rows can reference a page.
      if ((pg as any).showInProjects === false) continue
      const linkType = (pg as any).linkType || (pg as any).content?.linkType
      const linked = (pg as any).linkedPageSlug || (pg as any).content?.linkedPageSlug
      if (linkType === 'page' && isRealSlug(linked)) refs.add(linked)
      for (const item of (pg as any).items || []) {
        const itemLinkType = item.linkType || (item.type === 'page_link' ? 'page' : 'none')
        const itemSlug = item.linkedPageSlug || (item.type === 'page_link' ? item.externalUrl : null)
        if (itemLinkType === 'page' && isRealSlug(itemSlug)) refs.add(itemSlug)
      }
    }
    return refs
  }, [profile.projectPages, isRealSlug])

  // Resolve a card's linked content page (same profile, real slug).
  const findLinkedPage = (row: BuilderProjectPageRow | null): BuilderProjectPageRow | null => {
    if (!row || !isProjectCard(row)) return null
    const slug = linkedPageSlugOf(row)
    if (!slug) return null
    return (projectPages as BuilderProjectPageRow[]).find(
      (candidate) => candidate.slug === slug && candidate.id !== row.id,
    ) ?? null
  }

  const editingProjectCard = editingProjectPage ? isProjectCard(editingProjectPage) : false
  const editingLinkedSlug = editingProjectPage ? linkedPageSlugOf(editingProjectPage) : ''
  // Cards open their linked page; pages open their own slug. An unlinked card
  // has no public page of its own, so the live action is disabled instead of
  // guessing a slug that the public route would reject.
  const liveProjectSlug = editingProjectPage
    ? (editingProjectCard
        ? (editingLinkedSlug || '')
        : (editingProjectPage.slug || ''))
    : ''
  const liveHref = profile.username
    ? activePage !== 'home' && liveProjectSlug
      ? `/u/${profile.username}/projects/${liveProjectSlug}`
      : `/u/${profile.username}`
    : '#'
  const liveDisabled =
    profile.status !== 'PUBLISHED' ||
    (activePage !== 'home' &&
      !!editingProjectPage &&
      (!isRealSlug(liveProjectSlug) || String(editingProjectPage.id || '').startsWith('new-')))

  const focusLinkControl = (pageId: string) => {
    const el = document.getElementById(`pp-link-${pageId}`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    if (el instanceof HTMLElement) el.focus()
  }

  const handleCreateProjectPage = async () => {
    setCreatingProjectPage(true)
    try {
      const res = await createProjectPage()
      const realPage = (res as any)?.page || (res as any)?.projectPage || (res as any)?.data
      if (res.success && realPage) {
        updateProfile((p: any) => {
          const currentPages = p.projectPages || []
          // Identify any temp pages starting with "new-"
          const tempPageIds = new Set(
            currentPages
              .filter((item: any) => typeof item.id === 'string' && item.id.startsWith('new-'))
              .map((item: any) => item.id)
          )

          // a. Replace the temp page entry in state with the real page from DB response
          let replaced = false
          const updatedPages = currentPages.map((item: any) => {
            if (item.id === realPage.id || (typeof item.id === 'string' && item.id.startsWith('new-') && !replaced)) {
              replaced = true
              return { ...realPage, items: realPage.items || item.items || [] }
            }
            return item
          })
          if (!replaced) {
            updatedPages.push({ ...realPage, items: realPage.items || [] })
          }

          // b. If any project card has linkType="page" and linkedPageSlug = old temp ID, update it to the real slug.
          // A slug that belongs to an existing page (including a legitimate
          // `new-project-page`) is not a temporary ID and must be left alone.
          const knownSlugs = new Set(
            updatedPages
              .map((page: any) => (typeof page?.slug === 'string' ? page.slug : ''))
              .filter(Boolean),
          )
          const isTempTarget = (value: any) => {
            if (typeof value !== 'string' || !value) return false
            if (tempPageIds.has(value)) return true
            return (
              (value.startsWith('new-') || value.startsWith('project-new-')) &&
              !knownSlugs.has(value)
            )
          }
          const finalPages = updatedPages.map((proj: any) => {
            const updatedProj = { ...proj }
            const cardLinkType = proj.linkType || proj.content?.linkType
            const cardLinkedSlug = proj.linkedPageSlug || proj.content?.linkedPageSlug

            if (cardLinkType === 'page' && isTempTarget(cardLinkedSlug)) {
              updatedProj.linkedPageSlug = realPage.slug
              if (updatedProj.content) {
                updatedProj.content = {
                  ...updatedProj.content,
                  linkedPageSlug: realPage.slug,
                }
              }
            }

            if (proj.items && Array.isArray(proj.items)) {
              updatedProj.items = proj.items.map((item: any) => {
                const itemLinkType = item.linkType || (item.type === 'page_link' ? 'page' : 'none')
                const itemLinkedSlug = item.linkedPageSlug || (item.type === 'page_link' ? item.externalUrl : null)
                if (itemLinkType === 'page' && isTempTarget(itemLinkedSlug)) {
                  return {
                    ...item,
                    linkedPageSlug: realPage.slug,
                    externalUrl: item.type === 'page_link' ? realPage.slug : item.externalUrl,
                  }
                }
                return item
              })
            }

            return updatedProj
          })

          return {
            ...p,
            projectPages: finalPages,
          }
        })
        setActivePage(realPage.id)
        setSelectedSectionId(null)
        setSelectedSectionType(null)
        if (window.innerWidth < 768) {
          setLeftDrawerOpen(false)
          setRightSheetOpen(true)
        }
        toast('success', t('toasts.projectPageCreated'))
        toast('warning', t('toasts.linkPageHint'))
      } else {
        console.error('createProjectPage failed:', res.error)
        toast('error', getFriendlyErrorMessage((res as any)?.code ?? res.error ?? 'CREATE_PAGE_FAILED', locale))
      }
    } catch (err) {
      console.error('Failed to create project page', err)
      toast('error', getFriendlyErrorMessage('CREATE_PAGE_FAILED', locale))
    } finally {
      setCreatingProjectPage(false)
    }
  }

  const handleSelectProjectPage = (page: any) => {
    setActivePage(page.id)
    // Clear section selection
    setSelectedSectionId(null)
    setSelectedSectionType(null)
    if (window.innerWidth < 768) {
      setLeftDrawerOpen(false)
      setRightSheetOpen(true)
    }
  }

  // ---- URL-driven Builder navigation restoration -------------------------
  // The URL is the source of truth for tab/page/section so a refresh returns
  // the user to the same editing context. IDs are validated against the
  // loaded profile; missing/deleted targets fall back safely.
  const searchParams = useSearchParams()
  const restoredRef = useRef(false)
  const urlReadyRef = useRef(false)
  const scrollSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (restoredRef.current) return
    restoredRef.current = true
    const tab = searchParams.get('tab')
    const pageId = searchParams.get('page')
    const sectionId = searchParams.get('section')

    const page = pageId ? projectPages.find((p: any) => p.id === pageId) : null
    const section = sectionId ? sections.find((s: any) => s.id === sectionId) : null

    if (page) {
      handleSelectProjectPage(page)
    } else if (section && !(isFreePlan && isSectionLockedForFree(section.sectionType))) {
      setLeftTab('sections')
      setActivePage('home')
      handleSelectSection(section)
    } else if (tab === 'pages') {
      setLeftTab('pages')
    }

    // Restore window scroll for the same profile.
    try {
      const y = sessionStorage.getItem(`builder-scroll:${profile.id}`)
      if (y) requestAnimationFrame(() => window.scrollTo(0, Number(y)))
    } catch { /* storage unavailable */ }

    urlReadyRef.current = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  // Keep the URL in sync with the active tab/page/section (no navigation).
  useEffect(() => {
    if (!urlReadyRef.current) return
    const params = new URLSearchParams()
    if (leftTab === 'pages') params.set('tab', 'pages')
    if (activePage !== 'home') params.set('page', activePage)
    if (selectedSectionId) params.set('section', selectedSectionId)
    const qs = params.toString()
    const url = `/profile/builder${qs ? `?${qs}` : ''}`
    if (window.location.pathname + window.location.search !== url) {
      window.history.replaceState(null, '', url)
    }
  }, [leftTab, activePage, selectedSectionId])

  // Persist scroll position (throttled) so refresh can restore it.
  useEffect(() => {
    const onScroll = () => {
      if (scrollSaveTimer.current) return
      scrollSaveTimer.current = setTimeout(() => {
        scrollSaveTimer.current = null
        try {
          sessionStorage.setItem(`builder-scroll:${profile.id}`, String(window.scrollY))
        } catch { /* storage unavailable */ }
      }, 250)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (scrollSaveTimer.current) clearTimeout(scrollSaveTimer.current)
    }
  }, [profile.id])

  const updateProjectPageField = (pageId: string, field: string, value: any) => {
    updateProfile((p: any) => {
      const pages = p.projectPages || []
      const target = pages.find((pp: any) => pp.id === pageId)
      const oldSlug = typeof target?.slug === 'string' ? target.slug : ''
      const slugChanged = field === 'slug' && oldSlug !== '' && oldSlug !== value

      return {
        ...p,
        projectPages: pages.map((pp: any) => {
          if (pp.id === pageId) return { ...pp, [field]: value }
          if (!slugChanged) return pp

          const content = (pp.content && typeof pp.content === 'object') ? { ...pp.content } : {}
          const linked = pp.linkedPageSlug || content.linkedPageSlug
          const sourceItems = Array.isArray(pp.items) ? pp.items : []
          let itemsChanged = false
          const items = sourceItems.map((item: any) => {
            if (item && item.type === 'page_link' && (item.externalUrl === oldSlug || item.linkedPageSlug === oldSlug)) {
              itemsChanged = true
              return { ...item, externalUrl: value, linkedPageSlug: value }
            }
            return item
          })
          if (linked !== oldSlug && !itemsChanged) return pp
          return {
            ...pp,
            ...(linked === oldSlug
              ? { linkedPageSlug: value, content: { ...content, linkedPageSlug: value } }
              : { content }),
            items: itemsChanged ? items : pp.items,
          }
        }),
      }
    })
  }

  // Point a project card at a page (card → page by slug). Client state only
  // — persisted on the next manual save like every other builder edit.
  const linkCardToPage = (cardId: string, pageSlug: string) => {
    updateProfile((p: any) => ({
      ...p,
      projectPages: (p.projectPages || []).map((proj: any) => {
        if (proj.id !== cardId) return proj
        const content = { ...((proj as any).content || {}), linkType: 'page', linkedPageSlug: pageSlug }
        return { ...proj, linkType: 'page', linkedPageSlug: pageSlug, content }
      }),
    }))
  }

  // Remove every card link pointing at the given page slug.
  const unlinkPageFromCards = (pageSlug: string) => {
    updateProfile((p: any) => ({
      ...p,
      projectPages: (p.projectPages || []).map((proj: any) => {
        const linked = (proj as any).linkedPageSlug || (proj as any).content?.linkedPageSlug
        if (linked !== pageSlug) return proj
        const content = { ...((proj as any).content || {}), linkType: 'none', linkedPageSlug: '' }
        return { ...proj, linkType: 'none', linkedPageSlug: '', content }
      }),
    }))
  }

  const handleDeleteProjectPage = async (pageId: string) => {
    // Destructive + irreversible on the server (UI/UX #9): confirm first.
    const ok = await confirm({
      title: t('confirm.deleteProjectPageTitle'),
      message: t('confirm.deleteProjectPageMessage'),
      confirmLabel: t('confirm.confirm'),
      cancelLabel: t('confirm.cancel'),
      destructive: true,
    })
    if (!ok) return
    try {
      const pageToDelete = (profile.projectPages || []).find((pp: any) => pp.id === pageId)
      const pageSlug = pageToDelete?.slug
      const res = await deleteProjectPage(pageId)
      if (res.success) {
        updateProfile((p: any) => ({
          ...p,
          projectPages: (p.projectPages || [])
            .filter((pp: any) => pp.id !== pageId)
            .map((proj: any) => {
              const cardLink = (proj as any).linkedPageSlug || (proj as any).content?.linkedPageSlug
              if (pageSlug && (cardLink === pageSlug || cardLink === pageId)) {
                const nextContent = { ...((proj as any).content || {}), linkType: 'none', linkedPageSlug: '' }
                return { ...proj, linkType: 'none', linkedPageSlug: '', content: nextContent }
              }
              return proj
            })
        }))
        if (activePage === pageId) {
          setActivePage('home')
        }
        toast('success', t('toasts.projectPageDeleted'))
      } else {
        console.error('deleteProjectPage failed:', res.error)
        toast('error', getFriendlyErrorMessage((res as any)?.code ?? res.error ?? 'DELETE_PAGE_FAILED', locale))
      }
    } catch (err) {
      console.error('Failed to delete project page', err)
      toast('error', getFriendlyErrorMessage('DELETE_PAGE_FAILED', locale))
    }
  }

  // Render properties editor for selected section or project page
  const renderRightPanelContent = () => {
    // Project page editing
    if (activePage !== 'home' && editingProjectPage && !selectedSection) {
      const pp = editingProjectPage
      const ppIsCard = isProjectCard(pp)
      const ppLinkedPage = findLinkedPage(pp)
      return (
        <div className="space-y-6">
          <FormCard title={t('form.pageConfiguration')}>
            <div className="space-y-4">
              <div>
                <label htmlFor={`pp-title-${pp.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.pageTitle')}</label>
                <Input
                  id={`pp-title-${pp.id}`}
                  value={pp.title || ''}
                  onChange={(e) => {
                    updateProjectPageField(pp.id, 'title', e.target.value)
                    if (!pp.slug || pp.slug === 'untitled') {
                      updateProjectPageField(pp.id, 'slug', e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''))
                    }
                  }}
                  className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                />
              </div>
              <div>
                <label htmlFor={`pp-slug-${pp.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.urlSlug')}</label>
                <div className="flex">
                  <span className="inline-flex items-center px-3 rounded-s-md border border-e-0 border-[var(--color-border)] bg-[var(--color-surface-secondary)] text-[var(--color-text-muted)] text-xs">
                    /u/{profile.username}/projects/
                  </span>
                  <Input
                    id={`pp-slug-${pp.id}`}
                    value={pp.slug || ''}
                    onChange={(e) => updateProjectPageField(pp.id, 'slug', e.target.value.replace(/[^a-z0-9-]/g, '').replace(/(^-|-$)/g, ''))}
                    className="h-[44px] min-h-[44px] text-[15px] px-[12px] py-[10px] rounded-s-none flex-1"
                  />
                </div>
              </div>
              <div>
                <label htmlFor={`pp-link-${pp.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.linkToProject')}</label>
                {(() => {
                  const cardRows = (projectPages || []).filter(
                    (proj: any) => proj.showInProjects !== false && proj.id !== pp.id
                  )
                  const linkingCard = cardRows.find((proj: any) => {
                    const linked = (proj as any).linkedPageSlug || (proj as any).content?.linkedPageSlug
                    return linked === pp.slug
                  })
                  return (
                    <>
                      <Select
                        id={`pp-link-${pp.id}`}
                        value={linkingCard ? linkingCard.id : ''}
                        onChange={(value) => {
                          if (value) linkCardToPage(value, pp.slug)
                          else unlinkPageFromCards(pp.slug)
                        }}
                        options={[
                          { value: '', label: t('project.noLink') },
                          ...cardRows.map((proj: any) => ({
                            value: proj.id,
                            label: proj.title || proj.slug || t('common.untitled'),
                          })),
                        ]}
                      />
                      <p className="text-[11px] text-[var(--color-text-muted)] mt-1.5">
                        {t('misc.linkHint')}
                      </p>
                    </>
                  )
                })()}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <input
                    id={`pp-card-${pp.id}`}
                    type="checkbox"
                    checked={pp.showInProjects !== false}
                    onChange={(e) => updateProjectPageField(pp.id, 'showInProjects', e.target.checked)}
                    className="w-4 h-4 rounded border-[var(--color-border)] text-[var(--color-primary)] focus:ring-[var(--color-primary)] bg-[var(--color-surface)]"
                  />
                  <label htmlFor={`pp-card-${pp.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] cursor-pointer">
                    {t('misc.showAsCard')}
                  </label>
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)] mt-1.5">
                  {t('misc.showAsCardHint')}
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <input
                    id={`pp-published-${pp.id}`}
                    type="checkbox"
                    checked={pp.isPublished !== false}
                    onChange={(e) => updateProjectPageField(pp.id, 'isPublished', e.target.checked)}
                    className="w-4 h-4 rounded border-[var(--color-border)] text-[var(--color-primary)] focus:ring-[var(--color-primary)] bg-[var(--color-surface)]"
                  />
                  <label htmlFor={`pp-published-${pp.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] cursor-pointer">
                    {t('misc.publishPage')}
                  </label>
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)] mt-1.5">
                  {t('misc.publishPageHint')}
                </p>
              </div>
              <div>
                <label htmlFor={`pp-back-${pp.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.backButtonLabel')}</label>
                <Input
                  id={`pp-back-${pp.id}`}
                  value={pp.backButtonLabel || 'Back to Portfolio'}
                  onChange={(e) => updateProjectPageField(pp.id, 'backButtonLabel', e.target.value)}
                  className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                />
              </div>
            </div>
          </FormCard>

          <FormCard title={t('form.pageHeader')} subtitle={t('form.subtitlePageHeader')}>
            <div className="space-y-4">
              <div>
                <label htmlFor={`pp-desc-${pp.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.description')}</label>
                <textarea
                  id={`pp-desc-${pp.id}`}
                  value={pp.description || ''}
                  onChange={(e) => updateProjectPageField(pp.id, 'description', e.target.value)}
                  className="w-full min-h-[100px] resize-y rounded-lg border border-[var(--color-border)] bg-transparent p-3 text-[15px] text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-primary)]"
                />
              </div>
            </div>
          </FormCard>

          {ppIsCard && ppLinkedPage ? (
            <FormCard title={t('projectManager.linkedCardTitle')} subtitle={t('projectManager.linkedCardSubtitle')}>
              <div className="flex flex-col gap-3 rounded-xl border border-[var(--color-primary)]/25 bg-[var(--color-primary)]/5 p-4">
                <p className="text-[13px] leading-relaxed text-[var(--color-text-secondary)]">
                  {t('projectManager.linkedCardNotice', {
                    title: ppLinkedPage.title || ppLinkedPage.slug || '',
                  })}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleSelectProjectPage(ppLinkedPage)}
                  >
                    <ExternalLink className="h-4 w-4 me-1.5" />
                    {t('projectManager.editLinkedPage')}
                  </Button>
                  {!isFreePlan && profile.status === 'PUBLISHED' && isRealSlug(ppLinkedPage.slug) && ppLinkedPage.isPublished !== false && (
                    <a
                      href={`/u/${profile.username}/projects/${ppLinkedPage.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--color-border)] px-3 text-xs font-semibold text-[var(--color-text-secondary)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      {t('common.viewPage')}
                    </a>
                  )}
                </div>
              </div>
            </FormCard>
          ) : (
          <FormCard title={t('form.projectItems')} subtitle={t('form.subtitleProjectItems')}>
            <div className="space-y-4">
              {ppIsCard && (
                <div role="note" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
                  <p className="text-[12px] leading-relaxed text-[var(--color-text-secondary)]">
                    {t('projectManager.unlinkedCardNotice')}
                  </p>
                  <button
                    type="button"
                    onClick={() => focusLinkControl(pp.id)}
                    className="mt-2 inline-flex min-h-[32px] items-center gap-1 text-[12px] font-semibold text-[var(--color-primary)] hover:underline cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                    {t('projectManager.linkPageCta')}
                  </button>
                </div>
              )}
              <div>
                <label id={`pp-display-mode-${pp.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.displayMode')}</label>
                <div role="group" aria-labelledby={`pp-display-mode-${pp.id}`} className="flex rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-0.5">
                  <button
                    type="button"
                    onClick={() => updateProjectPageField(pp.id, 'displayMode', 'grid')}
                    className={`flex-1 py-2.5 text-sm font-semibold rounded-md transition-all cursor-pointer ${
                      (pp.displayMode || 'grid') === 'grid'
                        ? 'bg-[var(--color-surface)] text-[var(--color-primary)] shadow-sm'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    {t('display.grid')}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateProjectPageField(pp.id, 'displayMode', 'list')}
                    className={`flex-1 py-2.5 text-sm font-semibold rounded-md transition-all cursor-pointer ${
                      pp.displayMode === 'list'
                        ? 'bg-[var(--color-surface)] text-[var(--color-primary)] shadow-sm'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    {t('display.list')}
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {(pp.items || []).map((item: any, idx: number) => {
                  const itemMeta = readProjectItemCardMeta(pp.content, idx)
                  const visual = normalizeProjectCardVisual(itemMeta.cardVisual)
                  const itemLinks = itemMeta.links || []
                  const updateItemCard = (patch: ProjectItemCardMeta) => {
                    updateProfile((p: any) => ({
                      ...p,
                      projectPages: (p.projectPages || []).map((page: any) =>
                        page.id === pp.id
                          ? { ...page, content: withProjectItemCardMeta(page.content, idx, patch) }
                          : page
                      ),
                    }))
                  }
                  const setItemLinks = (links: ProjectItemCardLink[]) => updateItemCard({ links })
                  return (
                  <ItemCard
                    key={item.id}
                    title={item.title || t('common.item')}
                    onRemove={() => {
                      updateProfile((p: any) => ({
                        ...p,
                        projectPages: (p.projectPages || []).map((page: any) => {
                          if (page.id !== pp.id) return page
                          const nextItems = [...(page.items || [])]
                          nextItems.splice(idx, 1)
                          return {
                            ...page,
                            items: nextItems,
                            content: spliceProjectItemCards(page.content, idx, 1),
                          }
                        }),
                      }))
                      toast('info', t('toasts.itemRemoved'), {
                        label: t('common.undo'),
                        onClick: () => {
                          updateProfile((p: any) => ({
                            ...p,
                            projectPages: (p.projectPages || []).map((page: any) => {
                              if (page.id !== pp.id) return page
                              const restored = [...(page.items || [])]
                              restored.splice(Math.max(0, Math.min(idx, restored.length)), 0, item)
                              return {
                                ...page,
                                items: restored,
                                content: spliceProjectItemCards(page.content, idx, 0, [itemMeta]),
                              }
                            }),
                          }))
                        },
                      })
                    }}
                  >
                    <div className="flex flex-col gap-4 mt-2">
                      <div>
                        <label htmlFor={`pp-item-${item.id}-title`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.title')}</label>
                        <Input
                          id={`pp-item-${item.id}-title`}
                          value={item.title || ''}
                          onChange={(e) => {
                            const newItems = [...(pp.items || [])]
                            newItems[idx].title = e.target.value
                            updateProjectPageField(pp.id, 'items', newItems)
                          }}
                          className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px] font-semibold"
                        />
                      </div>
                      <div>
                        <label id={`pp-item-${item.id}-visual`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('project.cardVisual')}</label>
                        <div role="group" aria-labelledby={`pp-item-${item.id}-visual`} className="flex rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-0.5">
                          {(['image', 'file-icon', 'video', 'none'] as const).map((option) => (
                            <button
                              key={option}
                              type="button"
                              aria-pressed={visual === option}
                              onClick={() => updateItemCard({ cardVisual: option })}
                              className={`flex-1 cursor-pointer rounded-md py-1.5 text-[11px] font-semibold transition-colors ${
                                visual === option
                                  ? 'bg-[var(--color-surface)] text-[var(--color-primary)] shadow-sm'
                                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                              }`}
                            >
                              {option === 'image'
                                ? t('project.visualImage')
                                : option === 'file-icon'
                                  ? t('project.visualFileIcon')
                                  : option === 'video'
                                    ? t('project.visualVideo')
                                    : t('project.visualNone')}
                            </button>
                          ))}
                        </div>
                        {visual === 'file-icon' && (
                          <div className="mt-2 space-y-2">
                            <label htmlFor={`pp-item-${item.id}-filetype`} className="mb-1 block text-[11px] font-medium text-[var(--color-text-muted)]">{t('project.fileType')}</label>
                            <Select
                              id={`pp-item-${item.id}-filetype`}
                              value={normalizeProjectFileType(itemMeta.fileType)}
                              onChange={(value) => updateItemCard({ fileType: normalizeProjectFileType(value) })}
                              options={PROJECT_FILE_TYPES.filter((type) => type !== 'code').map((type) => ({
                                value: type,
                                label: t(`fileIcon.${type}`),
                              }))}
                            />
                            <div className="space-y-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-2">
                              <span className="text-[11px] font-semibold text-[var(--color-text-muted)]">{t('project.fileAttachment')}</span>
                              <div className="flex items-center gap-2">
                                <FileButton
                                  accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.mp4,.webm,.mov"
                                  disabled={isUploading(`project-item-file-${pp.id}-${item.id}`)}
                                  onFiles={(files) => void uploadProjectItemFile(pp.id, item.id, files?.[0])}
                                  aria-label={t('common.uploadFile')}
                                  className="h-[44px] shrink-0 px-3 text-xs"
                                >
                                  {isUploading(`project-item-file-${pp.id}-${item.id}`) && <Loader2 className="h-4 w-4 animate-spin" />}
                                  {isUploading(`project-item-file-${pp.id}-${item.id}`) ? `${t('common.uploading')} ${uploadPercent(`project-item-file-${pp.id}-${item.id}`)}%` : t('common.uploadFile')}
                                </FileButton>
                                {itemMeta.attachmentName ? (
                                  <span className="truncate text-xs text-[var(--color-text-muted)]">{itemMeta.attachmentName} {itemMeta.attachmentSize ? `· ${Math.round(itemMeta.attachmentSize / 1024)} KB` : ''}</span>
                                ) : (
                                  <span className="text-xs text-[var(--color-text-muted)]">{t('common.dragAndDropFile')}</span>
                                )}
                              </div>
                              {itemMeta.attachmentName && (
                                <div className="flex items-center justify-between gap-2">
                                  <a
                                    href={(() => {
                                      const m = typeof item.externalUrl === 'string' ? item.externalUrl.match(/^\/api\/files\/r2\/([a-zA-Z0-9_-]+)$/) : null
                                      return m ? `/portfolio/viewer/${encodeURIComponent(m[1])}` : (item.externalUrl || '#')
                                    })()}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs font-semibold text-[var(--color-primary)] hover:underline"
                                  >
                                    {t('common.explore') || 'Explore'}
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const newItems = [...(pp.items || [])]
                                      const i = newItems.findIndex((it: any) => it.id === item.id)
                                      if (i !== -1) {
                                        newItems[i] = { ...newItems[i], externalUrl: '' }
                                        updateProjectPageField(pp.id, 'items', newItems)
                                      }
                                      updateItemCard({ attachmentName: '', attachmentType: '', attachmentSize: 0, attachmentId: '' })
                                    }}
                                    aria-label={t('common.removeFile')}
                                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded p-1 text-[var(--color-text-muted)] hover:text-[var(--color-danger)]"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                      {visual === 'video' && (
                        <div className="mt-2 space-y-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-2">
                          <span className="text-[11px] font-semibold text-[var(--color-text-muted)]">{t('project.video')}</span>
                          <p className="text-[11px] text-[var(--color-text-muted)]">{t('project.videoLimit')}</p>
                          <div className="flex items-center gap-2">
                            <FileButton
                              accept="video/mp4,video/webm"
                              disabled={isUploading(`project-item-video-${pp.id}-${item.id}`)}
                              onFiles={(files) => void uploadProjectItemVideo(pp.id, item.id, files?.[0])}
                              aria-label={t('project.uploadVideo')}
                              className="h-[44px] shrink-0 px-3 text-xs"
                            >
                              {isUploading(`project-item-video-${pp.id}-${item.id}`) && <Loader2 className="h-4 w-4 animate-spin" />}
                              {isUploading(`project-item-video-${pp.id}-${item.id}`) ? `${t('common.uploading')} ${uploadPercent(`project-item-video-${pp.id}-${item.id}`)}%` : t('project.uploadVideo')}
                            </FileButton>
                            {itemMeta.videoName ? (
                              <span className="truncate text-xs text-[var(--color-text-muted)]">{itemMeta.videoName} {itemMeta.videoSize ? `· ${Math.round(itemMeta.videoSize / 1024)} KB` : ''}</span>
                            ) : null}
                          </div>
                          {itemMeta.videoUrl && (
                            <div className="flex items-center justify-between gap-2">
                              <video src={itemMeta.videoUrl} controls preload="metadata" className="w-full max-h-40 rounded-md border border-[var(--color-border)] bg-black" />
                              <button
                                type="button"
                                onClick={() => {
                                  updateItemCard({ videoName: '', videoType: '', videoSize: 0, videoId: '', videoUrl: '' })
                                }}
                                aria-label={t('common.removeFile')}
                                className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded p-1 text-[var(--color-text-muted)] hover:text-[var(--color-danger)]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                          <div>
                            <label htmlFor={`pp-item-${item.id}-video-aspect`} className="mb-1 block text-[11px] font-medium text-[var(--color-text-muted)]">{t('project.videoAspect')}</label>
                            <Select
                              id={`pp-item-${item.id}-video-aspect`}
                              value={normalizeProjectMediaAspect(itemMeta.videoAspect)}
                              onChange={(value) => updateItemCard({ videoAspect: normalizeProjectMediaAspect(value) })}
                              options={PROJECT_MEDIA_ASPECTS.map((a) => ({ value: a, label: t(`aspect.${a}`) }))}
                            />
                          </div>
                        </div>
                      )}
                      <div>
                        <label htmlFor={`pp-item-${item.id}-desc`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.description')}</label>
                        <textarea
                          id={`pp-item-${item.id}-desc`}
                          value={item.textContent || ''}
                          onChange={(e) => {
                            const newItems = [...(pp.items || [])]
                            newItems[idx].textContent = e.target.value
                            updateProjectPageField(pp.id, 'items', newItems)
                          }}
                          className="w-full min-h-[100px] resize-y rounded-lg border border-[var(--color-border)] bg-transparent p-3 text-[15px] text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-primary)]"
                        />
                      </div>
                      {visual === 'image' && (
                      <div>
                        <label htmlFor={`pp-item-${item.id}-image`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('common.imageUrl')}</label>
                        <div className="flex gap-2">
                          <Input
                            id={`pp-item-${item.id}-image`}
                            value={item.imageUrl || ''}
                            onChange={(e) => {
                              const newItems = [...(pp.items || [])]
                              newItems[idx].imageUrl = e.target.value
                              updateProjectPageField(pp.id, 'items', newItems)
                            }}
                            className="flex-1 min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                          />
                          <FileButton
                            accept="image/*"
                            disabled={isUploading(`project-item-${pp.id}-${item.id}`)}
                            onFiles={(files) =>
                              void uploadImage(`project-item-${pp.id}-${item.id}`, files?.[0], (url) => {
                                const newItems = [...(pp.items || [])]
                                newItems[idx].imageUrl = url
                                updateProjectPageField(pp.id, 'items', newItems)
                              })
                            }
                            className="h-[44px] min-h-[44px] px-3"
                          >
                            {isUploading(`project-item-${pp.id}-${item.id}`) && <Loader2 className="h-4 w-4 animate-spin" />}
                            {isUploading(`project-item-${pp.id}-${item.id}`) ? `${t('common.uploading')} ${uploadPercent(`project-item-${pp.id}-${item.id}`)}%` : t('common.upload')}
                          </FileButton>
                          {item.imageUrl && (
                            <ImageDeleteButton
                              onDelete={() => {
                                const newItems = [...(pp.items || [])]
                                newItems[idx].imageUrl = ''
                                updateProjectPageField(pp.id, 'items', newItems)
                              }}
                              className="h-[44px] min-h-[44px]"
                            />
                          )}
                        </div>
                        {(item.imageUrl || isUploading(`project-item-${pp.id}-${item.id}`)) && (
                          <div className="relative mt-2 h-24 w-full overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)]">
                            {item.imageUrl && (
                              <img src={item.imageUrl} alt={item.title || t('common.imageUrl')} className="h-full w-full object-cover" />
                            )}
                            <UploadOverlay active={isUploading(`project-item-${pp.id}-${item.id}`)} progress={uploadPercent(`project-item-${pp.id}-${item.id}`)} label={t('common.uploading')} />
                          </div>
                        )}
                        {item.imageUrl && (
                          <div className="mt-2 space-y-2">
                            <ImageDisplayControl
                              value={itemMeta.imageDisplay}
                              onChange={(next) => updateItemCard({ imageDisplay: next })}
                              idPrefix={`pp-item-${item.id}-display`}
                            />
                            {itemMeta.imageDisplay?.mode !== 'image' && itemMeta.imageDisplay?.fit !== 'contain' && (
                              <ImagePositionControl
                                src={item.imageUrl}
                                value={itemMeta.imagePosition}
                                onChange={(next: { x: number; y: number }) => updateItemCard({ imagePosition: next })}
                                label={t('field.imagePosition')}
                              />
                            )}
                          </div>
                        )}
                      </div>
                      )}
                      <div>
                        <label htmlFor={`pp-item-${item.id}-link`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('project.externalLink')}</label>
                        <Input
                          id={`pp-item-${item.id}-link`}
                          value={item.externalUrl || ''}
                          onChange={(e) => {
                            const newItems = [...(pp.items || [])]
                            newItems[idx].externalUrl = e.target.value
                            updateProjectPageField(pp.id, 'items', newItems)
                          }}
                          className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                          placeholder={t('placeholder.url')}
                        />
                      </div>
                      <div>
                        <label htmlFor={`pp-item-${item.id}-link-label`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('project.linkLabel')}</label>
                        <Input
                          id={`pp-item-${item.id}-link-label`}
                          value={itemMeta.linkLabel || ''}
                          onChange={(e) => updateItemCard({ linkLabel: e.target.value })}
                          className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                          placeholder={t('project.linkLabel')}
                        />
                      </div>
                      <div className="space-y-2 border-t border-[var(--color-border)] pt-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-[var(--color-text-primary)]">{t('project.extraLinks')}</span>
                          <button
                            type="button"
                            onClick={() => setItemLinks([...itemLinks, { label: '', url: '' }])}
                            className="inline-flex min-h-[32px] items-center gap-1 text-[12px] font-semibold text-[var(--color-primary)] hover:underline"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            {t('project.addExtraLink')}
                          </button>
                        </div>
                        {itemLinks.map((link, linkIndex) => (
                          <div key={linkIndex} className="space-y-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-2">
                            <div className="flex gap-2">
                              <Input
                                value={link.url || ''}
                                onChange={(e) => {
                                  const next = itemLinks.slice()
                                  next[linkIndex] = { ...next[linkIndex], url: e.target.value }
                                  setItemLinks(next)
                                }}
                                aria-label={t('project.externalUrl')}
                                placeholder={t('placeholder.url')}
                                className="flex-1"
                              />
                              <button
                                type="button"
                                onClick={() => setItemLinks(itemLinks.filter((_, i) => i !== linkIndex))}
                                aria-label={t('common.remove')}
                                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md border border-[var(--color-border)] text-[var(--color-text-muted)] hover:text-[var(--color-danger)]"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                            <Input
                              value={link.label || ''}
                              onChange={(e) => {
                                const next = itemLinks.slice()
                                next[linkIndex] = { ...next[linkIndex], label: e.target.value }
                                setItemLinks(next)
                              }}
                              aria-label={t('project.linkLabel')}
                              placeholder={t('project.linkLabel')}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </ItemCard>
                  )
                })}
                
                {(pp.items || []).length === 0 && (
                  <div className="text-center py-6 border border-dashed border-[var(--color-border)] rounded-xl bg-[var(--color-surface-secondary)]">
                    <p className="text-xs text-[var(--color-text-muted)] font-medium">{t('empty.projectPageItems')}</p>
                  </div>
                )}
                
                <AddActionCard 
                  onClick={() => {
                    updateProfile((p: any) => ({
                      ...p,
                      projectPages: (p.projectPages || []).map((page: any) => {
                        if (page.id !== pp.id) return page
                        const newItems = [...(page.items || []), {
                          id: Math.random().toString(36).substr(2, 9),
                          title: 'New Item',
                          type: 'external_link',
                        }]
                        return {
                          ...page,
                          items: newItems,
                          content: spliceProjectItemCards(page.content, newItems.length - 1, 0, [{}]),
                        }
                      }),
                    }))
                  }}
                  label={t('actions.addProjectItem')}
                  icon={Palette}
                />
              </div>
            </div>
          </FormCard>
          )}
        </div>
      )
    }

    if (!selectedSection || !selectedSectionType) {
      return <ThemeSettings profile={profile} updateProfile={updateProfile} />
    }

    const c = selectedSection.content || {}
    const loc = profile.localized || {}
    // Item 8: when the portfolio is bilingual, every profile text field gets a
    // second input for the other language, stored in the SAME `localized`
    // structure the renderer already reads ({ar,en}); empty values fall back.
    const langMode = getPortfolioLang(profile.appearance)
    const showEn = langMode === 'en' || langMode === 'both'
    const showAr = langMode === 'ar' || langMode === 'both'

    switch (selectedSectionType) {
      case 'hero':
        return (
          <div className="space-y-6">
            <FormCard title={t('form.profilePhoto')} subtitle={t('form.subtitleProfilePhoto')}>
              <div className="flex gap-2">
                <Input
                  value={profile.avatarUrl || ''}
                  onChange={e => updateProfile((p: any) => ({ ...p, avatarUrl: e.target.value }))}
                  placeholder={t('placeholder.imageUrl')}
                  className="flex-1 min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                />
                <FileButton
                  accept="image/*"
                  disabled={isUploading('avatar')}
                  onFiles={(files) =>
                    void uploadImage('avatar', files?.[0], (url) =>
                      updateProfile((p: any) => ({ ...p, avatarUrl: url })),
                    )
                  }
                  className="h-[44px] min-h-[44px] px-4"
                >
                  {isUploading('avatar') && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isUploading('avatar') ? `${t('common.uploading')} ${uploadPercent('avatar')}%` : t('common.upload')}
                </FileButton>
                {profile.avatarUrl && (
                  <ImageDeleteButton
                    onDelete={() =>
                      updateProfile((p: any) => ({
                        ...p,
                        avatarUrl: '',
                        appearance: { ...(p.appearance || {}), avatarPosition: { x: 50, y: 50 } },
                      }))
                    }
                    className="h-[44px] min-h-[44px]"
                  />
                )}
              </div>
              {(profile.avatarUrl || isUploading('avatar')) && (
                <div className="mt-2">
                  {profile.avatarUrl ? (
                    <>
                      <p className="mb-2 text-[13px] font-semibold text-[var(--color-text-primary)]">
                        {locale === 'ar' ? 'موضع الصورة داخل الإطار' : 'Image position inside the frame'}
                      </p>
                      <ImagePositionControl
                        src={profile.avatarUrl}
                        value={profile.appearance?.avatarPosition}
                        uploading={isUploading('avatar')}
                        progress={uploadPercent('avatar')}
                        label={locale === 'ar' ? 'موضع الصورة الشخصية' : 'Profile image position'}
                        onChange={(next) =>
                          updateProfile((p: any) => ({
                            ...p,
                            appearance: { ...(p.appearance || {}), avatarPosition: next },
                          }))
                        }
                      />
                    </>
                  ) : (
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border border-[var(--color-border)] bg-[var(--color-surface-secondary)] shadow-sm">
                      <UploadOverlay active={isUploading('avatar')} progress={uploadPercent('avatar')} label={t('common.uploading')} />
                    </div>
                  )}
                </div>
              )}
            </FormCard>

            <FormCard title={t('form.backgroundImage')} subtitle={t('form.subtitleBackgroundImage')}>
              <div className="space-y-4">
                <div>
                  <label htmlFor={`bg-image-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.backgroundImageUrl')}</label>
                  <div className="flex gap-2">
                    <Input
                      id={`bg-image-${selectedSection.id}`}
                      value={c.backgroundImage || ''}
                      onChange={(e) => updateSectionContentRaw(selectedSection.id, 'backgroundImage', e.target.value)}
                      placeholder={t('placeholder.url')}
                      className="flex-1 min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                    />
                    <FileButton
                      accept="image/*"
                      disabled={isUploading(`hero-background-${selectedSection.id}`)}
                      onFiles={(files) =>
                        void uploadImage(`hero-background-${selectedSection.id}`, files?.[0], (url) =>
                          updateSectionContentRaw(selectedSection.id, 'backgroundImage', url),
                        )
                      }
                      className="h-[44px] min-h-[44px] px-4"
                    >
                      {isUploading(`hero-background-${selectedSection.id}`) && <Loader2 className="h-4 w-4 animate-spin" />}
                      {isUploading(`hero-background-${selectedSection.id}`) ? `${t('common.uploading')} ${uploadPercent(`hero-background-${selectedSection.id}`)}%` : t('common.upload')}
                    </FileButton>
                    {c.backgroundImage && (
                      <ImageDeleteButton
                        onDelete={() => {
                          updateSectionContentRaw(selectedSection.id, 'backgroundImage', '')
                          updateSectionContentRaw(selectedSection.id, 'backgroundPosition', { x: 50, y: 50 })
                        }}
                        className="h-[44px] min-h-[44px]"
                      />
                    )}
                  </div>
                  {c.backgroundImage ? (
                    <div className="mt-2">
                      <p className="mb-2 text-[13px] font-semibold text-[var(--color-text-primary)]">
                        {locale === 'ar' ? 'موضع صورة الخلفية' : 'Background image position'}
                      </p>
                      <ImagePositionControl
                        src={c.backgroundImage}
                        value={c.backgroundPosition}
                        variant="wide"
                        uploading={isUploading(`hero-background-${selectedSection.id}`)}
                        progress={uploadPercent(`hero-background-${selectedSection.id}`)}
                        label={locale === 'ar' ? 'موضع صورة الخلفية' : 'Background image position'}
                        onChange={(next) =>
                          updateSectionContentRaw(selectedSection.id, 'backgroundPosition', next)
                        }
                      />
                    </div>
                  ) : isUploading(`hero-background-${selectedSection.id}`) ? (
                    <div className="relative mt-2 h-28 w-full overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)] shadow-sm">
                      <UploadOverlay active progress={uploadPercent(`hero-background-${selectedSection.id}`)} label={t('common.uploading')} />
                    </div>
                  ) : null}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor={`overlay-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)]">{t('field.overlayOpacity')}</label>
                    <span className="text-xs font-mono font-medium text-[var(--color-text-muted)]">
                      {Math.round((c.overlayOpacity !== undefined ? Number(c.overlayOpacity) : 0.5) * 100)}%
                    </span>
                  </div>
                  <input
                    id={`overlay-${selectedSection.id}`}
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={c.overlayOpacity !== undefined ? c.overlayOpacity : 0.5}
                    onChange={(e) => updateSectionContentRaw(selectedSection.id, 'overlayOpacity', parseFloat(e.target.value))}
                    className="w-full h-2 bg-[var(--color-surface-secondary)] rounded-lg appearance-none cursor-pointer accent-[var(--color-primary)]"
                  />
                  <p className="text-[11px] text-[var(--color-text-muted)] mt-1.5">
                    {t('misc.overlayHint')}
                  </p>
                </div>
              </div>
            </FormCard>

            <FormCard title={t('form.heroContent')} subtitle={t('form.subtitleHeroContent')}>
              <div className="space-y-4">
                <div className="space-y-3">
                  {showEn && (
                    <div>
                      <label htmlFor={`hero-display-name-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{showAr ? `${t('field.displayName')} (English)` : t('field.displayName')}</label>
                      <Input
                        id={`hero-display-name-${selectedSection.id}`}
                        value={loc.displayName?.en || profile.displayName || ''}
                        onChange={(e) => {
                          const val = e.target.value
                          updateProfile((p: any) => ({
                            ...p,
                            displayName: val,
                            localized: {
                              ...(p.localized || {}),
                              displayName: { ...(p.localized?.displayName || {}), en: val }
                            }
                          }))
                        }}
                        className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                        placeholder={t('placeholder.nameEn')}
                      />
                    </div>
                  )}
                  {showAr && (
                    <div dir="rtl">
                      <label htmlFor={`hero-display-name-ar-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{showEn ? `${t('field.displayName')} (عربي)` : t('field.displayName')}</label>
                      <Input
                        id={`hero-display-name-ar-${selectedSection.id}`}
                        value={loc.displayName?.ar || profile.displayName || ''}
                        onChange={(e) => {
                          const val = e.target.value
                          updateProfile((p: any) => ({
                            ...p,
                            localized: {
                              ...(p.localized || {}),
                              displayName: { ...(p.localized?.displayName || {}), ar: val }
                            }
                          }))
                        }}
                        className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px] text-right"
                        placeholder="مثال: أحمد علي"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  {showEn && (
                    <div>
                      <label htmlFor={`hero-job-title-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{showAr ? `${t('field.jobTitle')} (English)` : t('field.jobTitle')}</label>
                      <Input
                        id={`hero-job-title-${selectedSection.id}`}
                        value={loc.professionalTitle?.en || c.subtitle?.en || ''}
                        onChange={(e) => {
                          const val = e.target.value
                          updateProfile((p: any) => ({
                            ...p,
                            localized: {
                              ...(p.localized || {}),
                              professionalTitle: { ...(p.localized?.professionalTitle || {}), en: val }
                            }
                          }))
                          updateSectionContent(selectedSection.id, 'subtitle', 'en', val)
                        }}
                        className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                        placeholder={t('placeholder.jobTitleEn')}
                      />
                    </div>
                  )}
                  {showAr && (
                    <div dir="rtl">
                      <label htmlFor={`hero-job-title-ar-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{showEn ? `${t('field.jobTitle')} (عربي)` : t('field.jobTitle')}</label>
                      <Input
                        id={`hero-job-title-ar-${selectedSection.id}`}
                        value={loc.professionalTitle?.ar || c.subtitle?.ar || ''}
                        onChange={(e) => {
                          const val = e.target.value
                          updateProfile((p: any) => ({
                            ...p,
                            localized: {
                              ...(p.localized || {}),
                              professionalTitle: { ...(p.localized?.professionalTitle || {}), ar: val }
                            }
                          }))
                          updateSectionContent(selectedSection.id, 'subtitle', 'ar', val)
                        }}
                        className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px] text-right"
                        placeholder="مثال: مطوّر ويب"
                      />
                    </div>
                  )}
                </div>
              </div>
            </FormCard>
          </div>
        )

      case 'about':
        const aboutStats = c.stats || []
        return (
          <div className="space-y-6">
            <FormCard title={t('form.sectionContent')} subtitle={t('form.subtitleAbout')}>
              <div className="space-y-4">
                <div role="group" aria-labelledby={`about-icon-label-${selectedSection.id}`}>
                  <label id={`about-icon-label-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.icon')}</label>
                  <IconPicker
                    value={c.icon}
                    onChange={(val) => updateSectionContentRaw(selectedSection.id, 'icon', val)}
                  />
                </div>
                
                <div>
                  <label htmlFor={`about-heading-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.heading')}</label>
                  <Input
                    id={`about-heading-${selectedSection.id}`}
                    value={c.title?.en || 'About Me'}
                    onChange={(e) => updateSectionContent(selectedSection.id, 'title', 'en', e.target.value)}
                    className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                  />
                </div>

                <div>
                  <label htmlFor={`about-bio-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.detailedBiography')}</label>
                  <textarea
                    id={`about-bio-${selectedSection.id}`}
                    value={c.biography?.en !== undefined ? c.biography.en : (c.text?.en || '')}
                    onChange={(e) => updateSectionContent(selectedSection.id, 'biography', 'en', e.target.value)}
                    className="w-full min-h-[100px] resize-y rounded-lg border border-[var(--color-border)] bg-transparent p-3 text-[15px] text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-primary)]"
                    placeholder={t('placeholder.biography')}
                  />
                </div>
              </div>
            </FormCard>

            <FormCard title={t('field.image')} subtitle={t('field.imagePosition')}>
              <div className="space-y-3">
                <div className="flex gap-2">
                  <Input
                    value={c.image || ''}
                    onChange={(e) => updateSectionContentRaw(selectedSection.id, 'image', e.target.value)}
                    placeholder={t('placeholder.imageUrl')}
                    className="flex-1 min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                  />
                  <FileButton
                    accept="image/*"
                    disabled={isUploading(`about-image-${selectedSection.id}`)}
                    onFiles={(files) =>
                      void uploadImage(`about-image-${selectedSection.id}`, files?.[0], (url) =>
                        updateSectionContentRaw(selectedSection.id, 'image', url),
                      )
                    }
                    className="h-[44px] min-h-[44px] px-3"
                  >
                    {isUploading(`about-image-${selectedSection.id}`) && <Loader2 className="h-4 w-4 animate-spin" />}
                    {isUploading(`about-image-${selectedSection.id}`)
                      ? `${t('common.uploading')} ${uploadPercent(`about-image-${selectedSection.id}`)}%`
                      : t('common.upload')}
                  </FileButton>
                  {c.image && (
                    <ImageDeleteButton
                      onDelete={() => {
                        updateSectionContentRaw(selectedSection.id, 'image', '')
                        updateSectionContentRaw(selectedSection.id, 'imagePosition', { x: 50, y: 50 })
                      }}
                      className="h-[44px] min-h-[44px]"
                    />
                  )}
                </div>
                {c.image && (
                  <div className="space-y-3">
                    <ImageDisplayControl
                      value={c.imageDisplay}
                      onChange={(next) =>
                        updateSectionContentRaw(selectedSection.id, 'imageDisplay', next)
                      }
                      idPrefix={`about-image-${selectedSection.id}-display`}
                    />
                    {c.imageDisplay?.mode !== 'image' && c.imageDisplay?.fit !== 'contain' && (
                      <ImagePositionControl
                        src={c.image}
                        value={c.imagePosition}
                        variant="wide"
                        uploading={isUploading(`about-image-${selectedSection.id}`)}
                        progress={uploadPercent(`about-image-${selectedSection.id}`)}
                        label={t('field.imagePosition')}
                        onChange={(next: { x: number; y: number }) =>
                          updateSectionContentRaw(selectedSection.id, 'imagePosition', next)
                        }
                      />
                    )}
                  </div>
                )}
              </div>
            </FormCard>

            <FormCard title={t('form.statCards')} subtitle={t('form.subtitleStatCards')}>
              <div className="space-y-4">
                {aboutStats.map((stat: any, idx: number) => (
                  <ItemCard
                    key={idx}
                    onRemove={() => removeSectionArrayItem(selectedSection.id, 'stats', aboutStats, idx)}
                  >
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-xs text-[var(--color-text-muted)] font-medium w-10 shrink-0">{t('field.icon')}</span>
                      <div className="flex-1">
                        <IconPicker
                          value={stat.icon}
                          onChange={(val) => {
                            const newStats = [...aboutStats]
                            newStats[idx] = { ...newStats[idx], icon: val }
                            updateSectionContentRaw(selectedSection.id, 'stats', newStats)
                          }}
                        />
                      </div>
                    </div>
                    <div className="flex flex-col gap-3">
                      <div>
                        <label htmlFor={`stat-${selectedSection.id}-${idx}-value`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.value')}</label>
                        <Input
                          id={`stat-${selectedSection.id}-${idx}-value`}
                          value={stat.value}
                          onChange={(e) => {
                            const newStats = [...aboutStats]
                            newStats[idx] = { ...newStats[idx], value: e.target.value }
                            updateSectionContentRaw(selectedSection.id, 'stats', newStats)
                          }}
                          className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                          placeholder={t('placeholder.statValue')}
                        />
                      </div>
                      <div>
                        <label htmlFor={`stat-${selectedSection.id}-${idx}-label`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.label')}</label>
                        <Input
                          id={`stat-${selectedSection.id}-${idx}-label`}
                          value={stat.label}
                          onChange={(e) => {
                            const newStats = [...aboutStats]
                            newStats[idx] = { ...newStats[idx], label: e.target.value }
                            updateSectionContentRaw(selectedSection.id, 'stats', newStats)
                          }}
                          className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                          placeholder={t('placeholder.statLabel')}
                        />
                      </div>
                    </div>
                  </ItemCard>
                ))}
                {aboutStats.length === 0 && (
                  <div className="text-center py-6 border border-dashed border-[var(--color-border)] rounded-xl bg-[var(--color-surface-secondary)]">
                    <p className="text-xs text-[var(--color-text-muted)] font-medium">{t('empty.stats')}</p>
                  </div>
                )}
                <AddActionCard 
                  onClick={() => {
                    const newStats = [...aboutStats, { icon: 'trophy', value: '0', label: 'New Stat' }]
                    updateSectionContentRaw(selectedSection.id, 'stats', newStats)
                  }}
                  label={t('actions.addStat')}
                />
              </div>
            </FormCard>
          </div>
        )
case 'skills':
        const skillGroups = c.groups || []
        const fallbackSkills = c.skills || []
        return (
          <div className="space-y-6">
            <FormCard title={t('form.sectionContent')} subtitle={t('form.subtitleSkills')}>
              <div className="space-y-4">
                <div role="group" aria-labelledby={`skills-icon-label-${selectedSection.id}`}>
                  <label id={`skills-icon-label-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.icon')}</label>
                  <IconPicker
                    value={c.icon}
                    onChange={(val) => updateSectionContentRaw(selectedSection.id, 'icon', val)}
                  />
                </div>
                <div>
                  <label htmlFor={`skills-heading-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.heading')}</label>
                  <Input
                    id={`skills-heading-${selectedSection.id}`}
                    value={c.heading?.en || 'Skills & Expertise'}
                    onChange={(e) => updateSectionContent(selectedSection.id, 'heading', 'en', e.target.value)}
                    className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                  />
                </div>
                <div>
                  <label id={`skills-display-mode-label-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">
                    {t('skills.displayMode')}
                  </label>
                  <div
                    role="group"
                    aria-labelledby={`skills-display-mode-label-${selectedSection.id}`}
                    className="flex rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-0.5"
                  >
                    {[
                      { id: 'chips', label: t('skills.modeChips') },
                      { id: 'bars', label: t('skills.modeBars') },
                      { id: 'both', label: t('skills.modeBoth') },
                    ].map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        aria-pressed={(c.displayMode || 'chips') === mode.id}
                        onClick={() => updateSectionContentRaw(selectedSection.id, 'displayMode', mode.id)}
                        className={`flex-1 cursor-pointer rounded-md py-2 text-xs font-semibold transition-colors ${
                          (c.displayMode || 'chips') === mode.id
                            ? 'bg-[var(--color-surface)] text-[var(--color-primary)] shadow-sm'
                            : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </FormCard>

            <FormCard title={t('form.skillGroups')} subtitle={t('form.subtitleSkillGroups')}>
              <div className="space-y-4">
                {skillGroups.length > 0 ? skillGroups.map((group: any, gIdx: number) => (
                  <ItemCard
                    key={gIdx}
                    onRemove={() => removeSectionArrayItem(selectedSection.id, 'groups', skillGroups, gIdx)}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor={`skill-group-${selectedSection.id}-${gIdx}-name`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.groupName')}</label>
                        <Input
                          id={`skill-group-${selectedSection.id}-${gIdx}-name`}
                          value={group.name}
                          onChange={(e) => {
                            const newGroups = [...skillGroups]
                            newGroups[gIdx] = { ...group, name: e.target.value }
                            updateSectionContentRaw(selectedSection.id, 'groups', newGroups)
                          }}
                          className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px] font-semibold"
                          placeholder={t('placeholder.skills')}
                        />
                      </div>
                      <div role="group" aria-labelledby={`skill-group-${selectedSection.id}-${gIdx}-icon-label`}>
                        <label id={`skill-group-${selectedSection.id}-${gIdx}-icon-label`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">
                          {t('field.groupIcon')}
                        </label>
                        <IconPicker
                          value={group.icon}
                          onChange={(val: string | undefined) => {
                            const newGroups = [...skillGroups]
                            newGroups[gIdx] = { ...group, icon: val || null }
                            updateSectionContentRaw(selectedSection.id, 'groups', newGroups)
                          }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-2 mt-4">
                        <label id={`skill-group-${selectedSection.id}-${gIdx}-skills-label`} className="text-xs font-semibold text-[var(--color-text-primary)]">{t('field.skillsInGroup')}</label>
                        <button
                          type="button"
                          onClick={() => {
                            const newGroups = [...skillGroups]
                            newGroups[gIdx].skills = [...(group.skills || []), { name: 'New Skill', percentage: 80 }]
                            updateSectionContentRaw(selectedSection.id, 'groups', newGroups)
                          }}
                          className="text-xs font-semibold text-[var(--color-primary)] hover:underline cursor-pointer"
                        >
                          + {t('actions.addSkill')}
                        </button>
                      </div>
                      <div className="space-y-3" role="group" aria-labelledby={`skill-group-${selectedSection.id}-${gIdx}-skills-label`}>
                        {(group.skills || []).map((skill: any, sIdx: number) => (
                          <div key={sIdx} className="flex items-center gap-2">
                            <Input
                              value={skill.name}
                              onChange={(e) => {
                                const newGroups = [...skillGroups]
                                newGroups[gIdx].skills[sIdx].name = e.target.value
                                updateSectionContentRaw(selectedSection.id, 'groups', newGroups)
                              }}
                              placeholder={t('placeholder.skillName')}
                              className="flex-1 min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                            />
                            <div className="relative w-24 shrink-0">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={skill.percentage}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value, 10)
                                  const newGroups = [...skillGroups]
                                  newGroups[gIdx].skills[sIdx].percentage = isNaN(val) ? 0 : val
                                  updateSectionContentRaw(selectedSection.id, 'groups', newGroups)
                                }}
                                className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-[12px] py-[10px] min-h-[44px] h-[44px] text-[15px] text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-primary)] pe-7"
                              />
                              <span className="absolute end-2.5 top-1/2 -translate-y-1/2 text-xs text-[var(--color-text-muted)] pointer-events-none">%</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const newGroups = [...skillGroups]
                                newGroups[gIdx].skills.splice(sIdx, 1)
                                updateSectionContentRaw(selectedSection.id, 'groups', newGroups)
                              }}
                              className="p-2 text-[var(--color-text-muted)] hover:text-red-500 cursor-pointer"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                        {(!group.skills || group.skills.length === 0) && (
                          <div className="text-center py-3 bg-[var(--color-surface-secondary)] rounded-lg text-xs text-[var(--color-text-muted)]">{t('empty.skillsInGroup')}</div>
                        )}
                      </div>
                    </div>
                  </ItemCard>
                )) : fallbackSkills.length > 0 ? (
                  <div className="p-4 bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-900/30 rounded-xl text-sm text-amber-800 dark:text-amber-500">
                    {t('misc.legacySkills')}
                  </div>
                ) : (
                  <div className="text-center py-6 border border-dashed border-[var(--color-border)] rounded-xl bg-[var(--color-surface-secondary)]">
                    <p className="text-xs text-[var(--color-text-muted)] font-medium">{t('empty.skillGroups')}</p>
                  </div>
                )}
                
                <AddActionCard 
                  onClick={() => {
                    const newGroups = [...skillGroups, { name: 'New Group', icon: null, skills: [] }]
                    updateSectionContentRaw(selectedSection.id, 'groups', newGroups)
                  }}
                  label={t('actions.addSkillGroup')}
                  icon={Layers}
                />
              </div>
            </FormCard>
          </div>
        )
      case 'experience':
        const experienceItems = Array.isArray(c.items) ? c.items : []
        const expDisplayMode = c.displayMode || 'timeline'
        const experienceIds = experienceSortableIds(experienceItems)
        const moveExperienceItem = (from: number, to: number) => {
          if (from < 0 || from >= experienceItems.length) return
           if (to < 0 || to >= experienceItems.length) return
           if (from === to) return
          updateSectionContentRaw(selectedSection.id, 'items', arrayMove(experienceItems, from, to))
        }
        const storedExpSelectedId = selectedExpBySection[selectedSection.id]
        const selectedExpId =
          storedExpSelectedId && experienceIds.includes(storedExpSelectedId)
            ? storedExpSelectedId
            : (experienceIds[0] ?? null)
        const selectedExpIdx = selectedExpId ? experienceIds.indexOf(selectedExpId) : -1
        const selectedExpItem = selectedExpIdx >= 0 ? experienceItems[selectedExpIdx] : null
        const handleSelectExperience = (id: string) => {
          setSelectedExpBySection((prev) => ({ ...prev, [selectedSection.id]: id }))
        }
        const handleAddExperience = () => {
          const newId = Math.random().toString(36).slice(2, 11)
          const newItems = [...experienceItems, {
            id: newId,
            jobTitle: 'New Role',
            companyName: '',
            isCurrent: false
          }]
          updateSectionContentRaw(selectedSection.id, 'items', newItems)
          setSelectedExpBySection((prev) => ({ ...prev, [selectedSection.id]: newId }))
        }
        const handleRemoveExperience = (idx: number) => {
          const removedId = experienceIds[idx]
          const nextItems = experienceItems.filter((_: any, i: number) => i !== idx)
          const nextIds = experienceSortableIds(nextItems)
          let nextSelected: string | null = selectedExpId
          if (removedId === selectedExpId) {
            if (nextIds.length === 0) nextSelected = null
            else if (idx < nextIds.length) nextSelected = nextIds[idx]
            else nextSelected = nextIds[nextIds.length - 1]
          }
          setSelectedExpBySection((prev) => ({ ...prev, [selectedSection.id]: nextSelected }))
          removeSectionArrayItem(selectedSection.id, 'items', experienceItems, idx)
        }
        // Single mutation helper for one experience item: shallow-merges a patch
        // into items[i] and saves the array (object spread also carries the
        // legacy-row Symbol uid, keeping sortable ids stable across edits).
        const updateExperienceItem = (i: number, patch: Record<string, any>) => {
          const newItems = [...experienceItems]
          newItems[i] = { ...newItems[i], ...patch }
          updateSectionContentRaw(selectedSection.id, 'items', newItems)
        }
        // Bilingual setter for item sub-fields: keeps the `{en,ar}` shape and
        // upgrades legacy flat strings on first edit (item 8).
        const setExpField = (i: number, field: string, l: 'ar' | 'en', val: string) => {
          const cur = experienceItems[i][field]
          const obj = (cur && typeof cur === 'object') ? cur : { en: typeof cur === 'string' ? cur : '' }
          updateExperienceItem(i, { [field]: { ...obj, [l]: val } })
        }
        const expMonths = monthOptions(locale)
        const expYears = experienceYearOptions().map((year) => ({ value: year, label: year }))
        const monthPart = (value: unknown) => (isStoredMonth(value) ? value.slice(5, 7) : '')
        const yearPart = (value: unknown) => (isStoredMonth(value) ? value.slice(0, 4) : '')
        const setExpDatePart = (i: number, field: 'startDate' | 'endDate', part: 'month' | 'year', value: string) => {
          const current = isStoredMonth(experienceItems[i][field]) ? experienceItems[i][field] : ''
          const [currentYear, currentMonth] = current.split('-')
          let next = ''
          if (value) {
            const nextYear = part === 'year' ? value : currentYear || String(new Date().getFullYear())
            const nextMonth = part === 'month' ? value : currentMonth || '01'
            next = `${nextYear}-${nextMonth}`
          }
          updateExperienceItem(i, { [field]: next })
        }
        const editLegacyDate = (i: number, field: 'startDate' | 'endDate') => {
          updateExperienceItem(i, { [field]: parseLegacyExperienceDate(experienceItems[i][field]) })
        }
        const expRowTitle = (it: any) => pickLang(it.jobTitle, 'en') || t('experience.untitledRole')
        const expRowSubtitle = (it: any) => {
          const company = pickLang(it.companyName, 'en') || t('experience.untitledCompany')
          const range = formatExperienceRange(it.startDate, it.endDate, Boolean(it.isCurrent), locale)
          return range ? `${company} · ${range}` : company
        }
        return (
          <div className="space-y-6">
            <div id="experience-reorder-card" className="scroll-mt-4">
            <FormCard title={t('form.reorderExperienceItems')} subtitle={t('form.subtitleReorderExperienceItems')}>
              <div className="space-y-2">
                {experienceItems.length === 0 ? (
                  <p className="text-xs text-[var(--color-text-muted)] font-medium">{t('empty.experience')}</p>
                ) : (
                  experienceItems.map((item: any, idx: number) => (
                    <div
                      key={experienceIds[idx]}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)] px-3 py-2"
                    >
                      <span className="min-w-0 truncate text-sm font-medium text-[var(--color-text-primary)]">
                        {expRowTitle(item)}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          aria-label={t('experience.moveUp')}
                          title={t('experience.moveUp')}
                          disabled={idx === 0}
                          onClick={() => moveExperienceItem(idx, idx - 1)}
                          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                        >
                          <ChevronUp className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={t('experience.moveDown')}
                          title={t('experience.moveDown')}
                          disabled={idx === experienceItems.length - 1}
                          onClick={() => moveExperienceItem(idx, idx + 1)}
                          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                        >
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </FormCard>
            </div>
            <div id="experience-entries-card" className="scroll-mt-4">
            <FormCard title={t('form.experienceItems')} subtitle={t('experience.entriesListHint')}>
              <div className="space-y-3">
                <DndContext
                  id={`dnd-experience-list-${selectedSection.id}`}
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={(event) => {
                    const { active, over } = event
                    if (!over || active.id === over.id) return
                    const oldIndex = experienceIds.indexOf(String(active.id))
                    const newIndex = experienceIds.indexOf(String(over.id))
                    if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return
                    moveExperienceItem(oldIndex, newIndex)
                  }}
                >
                  <SortableContext items={experienceIds} strategy={verticalListSortingStrategy}>
                    <div className="max-h-80 space-y-2 overflow-y-auto scrollbar-thin pe-1">
                      {experienceItems.map((item: any, idx: number) => (
                        <SortableExperienceRow
                          key={experienceIds[idx]}
                          id={experienceIds[idx]}
                          index={idx}
                          total={experienceItems.length}
                          title={expRowTitle(item)}
                          subtitle={expRowSubtitle(item)}
                          logo={item.companyLogo}
                          selected={experienceIds[idx] === selectedExpId}
                          dragHandleLabel={t('experience.dragReorder')}
                          moveUpLabel={t('experience.moveUp')}
                          moveDownLabel={t('experience.moveDown')}
                          selectLabel={t('experience.selectRow', { name: pickLang(item.jobTitle, 'en') || 'New Role' })}
                          removeLabel={t('common.removeItem')}
                          onSelect={() => handleSelectExperience(experienceIds[idx])}
                          onMoveUp={() => moveExperienceItem(idx, idx - 1)}
                          onMoveDown={() => moveExperienceItem(idx, idx + 1)}
                          onDelete={() => handleRemoveExperience(idx)}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>

                {experienceItems.length === 0 && (
                  <div className="text-center py-6 border border-dashed border-[var(--color-border)] rounded-xl bg-[var(--color-surface-secondary)]">
                    <p className="text-xs text-[var(--color-text-muted)] font-medium">{t('empty.experience')}</p>
                  </div>
                )}

                <AddActionCard
                  onClick={handleAddExperience}
                  label={t('actions.addExperience')}
                  icon={Briefcase}
                />
              </div>
            </FormCard>
            </div>

            <FormCard title={t('form.sectionSettings')} subtitle={t('form.subtitleSectionSettings')}>
              <div className="space-y-4">
                <div>
                  <label id={`exp-display-mode-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">
                    {t('field.displayMode')}
                  </label>
                  <div role="group" aria-labelledby={`exp-display-mode-${selectedSection.id}`} className="flex rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-0.5">
                    {['timeline', 'grid', 'list'].map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => updateSectionContentRaw(selectedSection.id, 'displayMode', mode)}
                        className={`flex-1 py-2.5 text-sm font-semibold rounded-md transition-all cursor-pointer ${
                          expDisplayMode === mode
                            ? 'bg-[var(--color-surface)] text-[var(--color-primary)] shadow-sm'
                            : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                        }`}
                      >
                        {t(`display.${mode}`)}
                      </button>
                    ))}
                  </div>
                </div>

                <div role="group" aria-labelledby={`exp-section-icon-label-${selectedSection.id}`}>
                  <label id={`exp-section-icon-label-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">
                    {t('field.sectionIcon')}
                  </label>
                  <IconPicker
                    value={c.icon}
                    onChange={(val) => updateSectionContentRaw(selectedSection.id, 'icon', val)}
                  />
                </div>
              </div>
            </FormCard>

            <FormCard title={t('form.sectionContent')} subtitle={t('form.subtitleExperience')}>
              <div className="space-y-4">
                <div>
                  <label htmlFor={`exp-heading-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.heading')}</label>
                  <Input
                    id={`exp-heading-${selectedSection.id}`}
                    value={c.heading?.en || 'Work Experience'}
                    onChange={(e) => updateSectionContent(selectedSection.id, 'heading', 'en', e.target.value)}
                    className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                  />
                </div>

                <div>
                  <label htmlFor={`exp-desc-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.descriptionOptional')}</label>
                  <textarea
                    id={`exp-desc-${selectedSection.id}`}
                    value={c.description?.en || ''}
                    onChange={(e) => updateSectionContent(selectedSection.id, 'description', 'en', e.target.value)}
                    className="w-full min-h-[100px] resize-y rounded-lg border border-[var(--color-border)] bg-transparent p-3 text-[15px] text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-primary)]"
                  />
                </div>
              </div>
            </FormCard>

            <div id="experience-detail-card" className="scroll-mt-4">
            <FormCard title={t('experience.selectedEntry')} subtitle={t('experience.selectedEntryHint')}>
              <div className="space-y-4">
                {selectedExpItem && selectedExpIdx >= 0 ? (
                      <div key={experienceIds[selectedExpIdx]} id={`experience-detail-${experienceIds[selectedExpIdx]}`} className="scroll-mt-4">
                      <ItemCard
                        title={expRowTitle(selectedExpItem)}
                        subtitle={expRowSubtitle(selectedExpItem)}
                        onRemove={() => handleRemoveExperience(selectedExpIdx)}
                      >
                        <div className="flex flex-col gap-4 mt-3">
                          <BiField
                            idBase={`exp-${selectedExpItem.id}-job`}
                            label={t('field.jobTitle')}
                            value={selectedExpItem.jobTitle}
                            showEn={showEn}
                            showAr={showAr}
                            onChange={(l, v) => setExpField(selectedExpIdx, 'jobTitle', l, v)}
                          />
                          <BiField
                            idBase={`exp-${selectedExpItem.id}-company`}
                            label={t('field.companyName')}
                            value={selectedExpItem.companyName}
                            showEn={showEn}
                            showAr={showAr}
                            onChange={(l, v) => setExpField(selectedExpIdx, 'companyName', l, v)}
                          />
                        <div>
                          <label htmlFor={`exp-${selectedExpItem.id}-logo`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.companyLogoUrl')}</label>
                          <div className="flex gap-2">
                            {(selectedExpItem.companyLogo || isUploading(`experience-logo-${selectedExpItem.id}`)) && (
                              <div className="relative h-[44px] w-[44px] shrink-0 overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)]">
                                {selectedExpItem.companyLogo && (
                                  <img src={selectedExpItem.companyLogo} alt={t('field.companyLogoUrl')} className="h-full w-full object-cover" />
                                )}
                                <UploadOverlay active={isUploading(`experience-logo-${selectedExpItem.id}`)} progress={uploadPercent(`experience-logo-${selectedExpItem.id}`)} label={t('common.uploading')} />
                              </div>
                            )}
                            <Input
                              id={`exp-${selectedExpItem.id}-logo`}
                              value={selectedExpItem.companyLogo || ''}
                              onChange={(e) => {
                                updateExperienceItem(selectedExpIdx, { companyLogo: e.target.value })
                              }}
                              className="flex-1 min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                              placeholder={t('placeholder.url')}
                            />
                            <FileButton
                              accept="image/*"
                              disabled={isUploading(`experience-logo-${selectedExpItem.id}`)}
                              onFiles={(files) =>
                                void uploadImage(`experience-logo-${selectedExpItem.id}`, files?.[0], (url) => {
                                  updateExperienceItem(selectedExpIdx, { companyLogo: url })
                                })
                              }
                              className="h-[44px] min-h-[44px] px-3"
                            >
                              {isUploading(`experience-logo-${selectedExpItem.id}`) && <Loader2 className="h-4 w-4 animate-spin" />}
                              {isUploading(`experience-logo-${selectedExpItem.id}`) ? `${t('common.uploading')} ${uploadPercent(`experience-logo-${selectedExpItem.id}`)}%` : t('common.upload')}
                            </FileButton>
                            {selectedExpItem.companyLogo && (
                              <ImageDeleteButton
                                onDelete={() => {
                                  updateExperienceItem(selectedExpIdx, { companyLogo: '' })
                                }}
                                className="h-[44px] min-h-[44px]"
                              />
                            )}
                          </div>
                        </div>
                        
                        <div>
                          <label htmlFor={`exp-${selectedExpItem.id}-start`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.startDate')}</label>
                          {isLegacyExperienceDate(selectedExpItem.startDate) ? (
                            <div className="flex min-h-[44px] items-center gap-2 rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-surface-secondary)] px-3 py-2">
                              <span className="min-w-0 flex-1 truncate text-[14px] text-[var(--color-text-primary)]" title={selectedExpItem.startDate}>
                                {selectedExpItem.startDate}
                              </span>
                              <button
                                type="button"
                                onClick={() => editLegacyDate(selectedExpIdx, 'startDate')}
                                className="shrink-0 cursor-pointer rounded-md border border-[var(--color-border)] px-2 py-1 text-[11px] font-semibold text-[var(--color-primary)] hover:border-[var(--color-primary)]"
                              >
                                {t('misc.editDate')}
                              </button>
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-2">
                              <Select
                                id={`exp-${selectedExpItem.id}-start-month`}
                                value={monthPart(selectedExpItem.startDate)}
                                onChange={(value) => setExpDatePart(selectedExpIdx, 'startDate', 'month', value)}
                                placeholder={t('field.month')}
                                options={expMonths}
                              />
                              <Select
                                id={`exp-${selectedExpItem.id}-start-year`}
                                value={yearPart(selectedExpItem.startDate)}
                                onChange={(value) => setExpDatePart(selectedExpIdx, 'startDate', 'year', value)}
                                placeholder={t('field.year')}
                                options={expYears}
                              />
                            </div>
                          )}
                        </div>
                        <div>
                          <label htmlFor={`exp-${selectedExpItem.id}-end`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.endDate')}</label>
                          {selectedExpItem.isCurrent ? (
                            <div className="flex min-h-[44px] items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)] px-3 py-2 text-[14px] font-semibold text-[var(--color-primary)]">
                              {presentLabel(locale)}
                            </div>
                          ) : isLegacyExperienceDate(selectedExpItem.endDate) ? (
                            <div className="flex min-h-[44px] items-center gap-2 rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-surface-secondary)] px-3 py-2">
                              <span className="min-w-0 flex-1 truncate text-[14px] text-[var(--color-text-primary)]" title={selectedExpItem.endDate}>
                                {selectedExpItem.endDate}
                              </span>
                              <button
                                type="button"
                                onClick={() => editLegacyDate(selectedExpIdx, 'endDate')}
                                className="shrink-0 cursor-pointer rounded-md border border-[var(--color-border)] px-2 py-1 text-[11px] font-semibold text-[var(--color-primary)] hover:border-[var(--color-primary)]"
                              >
                                {t('misc.editDate')}
                              </button>
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-2">
                              <Select
                                id={`exp-${selectedExpItem.id}-end-month`}
                                value={monthPart(selectedExpItem.endDate)}
                                onChange={(value) => setExpDatePart(selectedExpIdx, 'endDate', 'month', value)}
                                placeholder={t('field.month')}
                                options={expMonths}
                                disabled={selectedExpItem.isCurrent}
                              />
                              <Select
                                id={`exp-${selectedExpItem.id}-end-year`}
                                value={yearPart(selectedExpItem.endDate)}
                                onChange={(value) => setExpDatePart(selectedExpIdx, 'endDate', 'year', value)}
                                placeholder={t('field.year')}
                                options={expYears}
                                disabled={selectedExpItem.isCurrent}
                              />
                            </div>
                          )}
                          <div className="flex items-center gap-2 mt-2">
                            <input
                              type="checkbox"
                              checked={selectedExpItem.isCurrent || false}
                              onChange={(e) => {
                                updateExperienceItem(selectedExpIdx, e.target.checked ? { isCurrent: true, endDate: '' } : { isCurrent: false })
                              }}
                              className="w-4 h-4 rounded border-[var(--color-border)] text-[var(--color-primary)] focus:ring-[var(--color-primary)] bg-[var(--color-surface)]"
                              id={`current-${selectedExpItem.id}`}
                            />
                            <label htmlFor={`current-${selectedExpItem.id}`} className="text-xs font-medium text-[var(--color-text-secondary)] cursor-pointer">
                              {t('misc.currentlyWorking')}
                            </label>
                          </div>
                          {experienceDateError(selectedExpItem, locale) && (
                            <p role="alert" className="mt-2 text-xs font-semibold text-[var(--color-danger)]">
                              {experienceDateError(selectedExpItem, locale)}
                            </p>
                          )}
                        </div>
  
                        <BiField
                          idBase={`exp-${selectedExpItem.id}-location`}
                          label={t('field.location')}
                          value={selectedExpItem.location}
                          showEn={showEn}
                          showAr={showAr}
                          onChange={(l, v) => setExpField(selectedExpIdx, 'location', l, v)}
                          placeholderEn={t('placeholder.locationEn')}
                          placeholderAr={t('placeholder.locationAr')}
                        />
                        <div>
                          <label htmlFor={`exp-${selectedExpItem.id}-mode`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.workMode')}</label>
                          <Select
                            id={`exp-${selectedExpItem.id}-mode`}
                            value={selectedExpItem.workMode || ''}
                            onChange={(value) => {
                              updateExperienceItem(selectedExpIdx, { workMode: value })
                            }}
                            placeholder={t('common.select')}
                            options={[
                              { value: 'Remote', label: t('display.remote') },
                              { value: 'Hybrid', label: t('display.hybrid') },
                              { value: 'On-site', label: t('display.onsite') },
                            ]}
                          />
                        </div>
  
                        <div>
                          <label htmlFor={`exp-${selectedExpItem.id}-desc`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.descriptionBullets')}</label>
                          <textarea
                            id={`exp-${selectedExpItem.id}-desc`}
                            value={selectedExpItem.description || ''}
                            onChange={(e) => {
                              updateExperienceItem(selectedExpIdx, { description: e.target.value })
                            }}
                            className="w-full min-h-[100px] resize-y rounded-lg border border-[var(--color-border)] bg-transparent p-3 text-[15px] text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-primary)]"
                            placeholder={t('placeholder.experienceBullets')}
                          />
                        </div>
                      </div>
                      </ItemCard>
                      </div>
                ) : (
                  <div className="text-center py-6 border border-dashed border-[var(--color-border)] rounded-xl bg-[var(--color-surface-secondary)]">
                    <p className="text-xs text-[var(--color-text-muted)] font-medium">{experienceItems.length === 0 ? t('empty.experience') : t('experience.noSelection')}</p>
                  </div>
                )}
              </div>
            </FormCard>
            </div>
          </div>
        )
      case 'services':
        const services = c.services || []
        const setServiceField = (i: number, field: string, l: 'ar' | 'en', val: string) => {
          const newServices = [...services]
          const cur = newServices[i][field]
          const obj = (cur && typeof cur === 'object') ? cur : { en: typeof cur === 'string' ? cur : '' }
          newServices[i] = { ...newServices[i], [field]: { ...obj, [l]: val } }
          updateSectionContentRaw(selectedSection.id, 'services', newServices)
        }
        return (
          <div className="space-y-6">
            <FormCard title={t('form.sectionContent')} subtitle={t('form.subtitleServices')}>
              <div className="space-y-4">
                <div role="group" aria-labelledby={`services-icon-label-${selectedSection.id}`}>
                  <label id={`services-icon-label-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">
                    {t('field.sectionIcon')}
                  </label>
                  <IconPicker
                    value={c.icon}
                    onChange={(val) => updateSectionContentRaw(selectedSection.id, 'icon', val)}
                  />
                </div>

                <div>
                  <label htmlFor={`services-heading-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">
                    {t('field.sectionHeading')}
                  </label>
                  <Input
                    id={`services-heading-${selectedSection.id}`}
                    value={c.title?.en || 'Services'}
                    onChange={(e) => updateSectionContent(selectedSection.id, 'title', 'en', e.target.value)}
                    className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                  />
                </div>

                <div>
                  <label htmlFor={`services-desc-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">
                    {t('field.sectionDescription')}
                  </label>
                  <textarea
                    id={`services-desc-${selectedSection.id}`}
                    value={c.description?.en || ''}
                    onChange={(e) => updateSectionContent(selectedSection.id, 'description', 'en', e.target.value)}
                    className="w-full min-h-[100px] resize-y rounded-lg border border-[var(--color-border)] bg-transparent p-3 text-[15px] text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                    placeholder={t('placeholder.serviceDescription')}
                  />
                </div>
              </div>
            </FormCard>

            <FormCard title={t('form.servicesList')} subtitle={t('form.subtitleServicesList')}>
              <div className="space-y-4">
                {services.map((service: any, idx: number) => (
                  <ItemCard
                    key={idx}
                    title={pickLang(service.title, 'en') || 'New Service'}
                    onRemove={() => removeSectionArrayItem(selectedSection.id, 'services', services, idx)}
                  >
                    <div className="flex flex-col gap-4 mt-2">
                      <div role="group" aria-labelledby={`service-${idx}-icon-label`}>
                        <label id={`service-${idx}-icon-label`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.serviceIcon')}</label>
                        <IconPicker
                          value={service.icon}
                          onChange={(val) => {
                            const newServices = [...services]
                            newServices[idx] = { ...newServices[idx], icon: val }
                            updateSectionContentRaw(selectedSection.id, 'services', newServices)
                          }}
                        />
                      </div>
                      <BiField
                        idBase={`service-${idx}-title`}
                        label={t('field.serviceTitle')}
                        value={service.title}
                        showEn={showEn}
                        showAr={showAr}
                        onChange={(l, v) => setServiceField(idx, 'title', l, v)}
                        placeholderEn={t('placeholder.serviceTitleEn')}
                        placeholderAr={t('placeholder.serviceTitleAr')}
                      />
                      <BiField
                        idBase={`service-${idx}-desc`}
                        label={t('field.serviceDescription')}
                        value={service.description}
                        showEn={showEn}
                        showAr={showAr}
                        multiline
                        onChange={(l, v) => setServiceField(idx, 'description', l, v)}
                        placeholderEn={t('placeholder.serviceDescEn')}
                        placeholderAr={t('placeholder.serviceDescAr')}
                      />
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label id={`service-${idx}-features-label`} className="text-xs font-semibold text-[var(--color-text-primary)]">{t('field.features')}</label>
                          <button
                            type="button"
                            onClick={() => {
                              const newServices = [...services]
                              const features = [...(newServices[idx].features || []), '']
                              newServices[idx] = { ...newServices[idx], features }
                              updateSectionContentRaw(selectedSection.id, 'services', newServices)
                            }}
                            className="text-xs text-[var(--color-primary)] hover:underline cursor-pointer font-medium"
                          >
                            + {t('actions.addFeature')}
                          </button>
                        </div>
                      <div className="space-y-3" role="group" aria-labelledby={`service-${idx}-features-label`}>
                          {(service.features || []).map((feature: string, fi: number) => (
                            <div key={fi} className="flex items-center gap-2">
                              <Input
                                value={feature}
                                onChange={(e) => {
                                  const newServices = [...services]
                                  const features = [...(newServices[idx].features || [])]
                                  features[fi] = e.target.value
                                  newServices[idx] = { ...newServices[idx], features }
                                  updateSectionContentRaw(selectedSection.id, 'services', newServices)
                                }}
                                placeholder={t('placeholder.featureText')}
                                className="flex-1 min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                              />
                              <button
                                type="button"
                                aria-label={t('common.removeFeature')}
                                onClick={async () => {
                                  const ok = await confirm({
                                    title: t('confirm.removeFeatureTitle'),
                                    message: t('confirm.removeFeatureMessage'),
                                    confirmLabel: t('confirm.confirm'),
                                    cancelLabel: t('confirm.cancel'),
                                    destructive: true,
                                  })
                                  if (!ok) return
                                  const newServices = [...services]
                                  const features = (newServices[idx].features || []).filter((_: any, i: number) => i !== fi)
                                  newServices[idx] = { ...newServices[idx], features }
                                  updateSectionContentRaw(selectedSection.id, 'services', newServices)
                                }}
                                className="p-2 text-[var(--color-danger)] hover:opacity-80 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] rounded-md"
                                title={t('common.removeFeature')}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </ItemCard>
                ))}
                
                {services.length === 0 && (
                  <div className="text-center py-6 border border-dashed border-[var(--color-border)] rounded-xl bg-[var(--color-surface-secondary)]">
                    <p className="text-xs text-[var(--color-text-muted)] font-medium">{t('empty.services')}</p>
                  </div>
                )}
                
                <AddActionCard 
                  onClick={() => {
                    const newServices = [...services, { icon: 'code', title: 'New Service', description: '', features: [] }]
                    updateSectionContentRaw(selectedSection.id, 'services', newServices)
                  }}
                  label={t('actions.addService')}
                  icon={Briefcase}
                />
              </div>
            </FormCard>
          </div>
        )

      case 'projects':
        const displayMode = c.displayMode || 'grid'
        return (
          <div className="space-y-6">
            <FormCard title={t('form.sectionSettings')} subtitle={t('form.subtitleSectionSettings')}>
              <div className="space-y-4">
                <div>
                  <label id={`projects-display-mode-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">
                    {t('field.displayMode')}
                  </label>
                  <div role="group" aria-labelledby={`projects-display-mode-${selectedSection.id}`} className="flex rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-0.5">
                    <button
                      type="button"
                      onClick={() => updateSectionContentRaw(selectedSection.id, 'displayMode', 'grid')}
                      className={`flex-1 py-2.5 text-sm font-semibold rounded-md transition-all cursor-pointer ${
                        displayMode === 'grid'
                          ? 'bg-[var(--color-surface)] text-[var(--color-primary)] shadow-sm'
                          : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                      }`}
                    >
                      Grid
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSectionContentRaw(selectedSection.id, 'displayMode', 'list')}
                      className={`flex-1 py-2.5 text-sm font-semibold rounded-md transition-all cursor-pointer ${
                        displayMode === 'list'
                          ? 'bg-[var(--color-surface)] text-[var(--color-primary)] shadow-sm'
                          : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                      }`}
                    >
                      List
                    </button>
                  </div>
                </div>

                <div role="group" aria-labelledby={`projects-icon-label-${selectedSection.id}`}>
                  <label id={`projects-icon-label-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">
                    {t('field.sectionIcon')}
                  </label>
                  <IconPicker
                    value={c.icon}
                    onChange={(val) => updateSectionContentRaw(selectedSection.id, 'icon', val)}
                  />
                </div>
              </div>
            </FormCard>

            <FormCard title={t('form.sectionContent')} subtitle={t('form.subtitleProjects')}>
              <div>
                <label htmlFor={`projects-heading-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.sectionHeading')}</label>
                <Input
                  id={`projects-heading-${selectedSection.id}`}
                  value={c.title?.en || 'Featured Projects'}
                  onChange={(e) => updateSectionContent(selectedSection.id, 'title', 'en', e.target.value)}
                  className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                />
              </div>
            </FormCard>

            <FormCard title={t('form.projectCards')} subtitle={t('form.subtitleProjectCards')}>
              <ProjectManager
                profile={profile}
                updateProfile={updateProfile}
                isCardMode={true}
                allProjectPages={projectPages}
                projectIdAliases={projectIdAliases}
                isFree={isFreePlan}
                groups={Array.isArray(c.groups) ? c.groups : []}
                onGroupsChange={(next) => updateSectionContentRaw(selectedSection.id, 'groups', next)}
                showEn={showEn}
                showAr={showAr}
                onEditingCardChange={CARD_DIAGNOSTICS_ENABLED ? setDiagnosticCard : undefined}
                ImagePositionControl={ImagePositionControl}
              />
            </FormCard>
          </div>
        )

      case 'footer':
        const footerLinks = (Array.isArray(profile.contactLinks) && profile.contactLinks.length > 0)
          ? profile.contactLinks
          : (Array.isArray(c.links) ? c.links : [])
        return (
          <div className="space-y-6">
            <FormCard title={t('form.footerContent')} subtitle={t('form.subtitleFooterContent')}>
              <div className="space-y-4">
                <div>
                  <label htmlFor={`footer-headline-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.headline')}</label>
                  <Input
                    id={`footer-headline-${selectedSection.id}`}
                    value={c.headline?.en ?? (typeof c.headline === 'string' ? c.headline : 'Work with me')}
                    onChange={(e) => updateSectionContent(selectedSection.id, 'headline', 'en', e.target.value)}
                    className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                    placeholder={t('placeholder.footerHeadline')}
                  />
                </div>

                <div>
                  <label htmlFor={`footer-subheading-${selectedSection.id}`} className="text-[13px] font-semibold text-[var(--color-text-primary)] mb-2 block">{t('field.subheadingOptional')}</label>
                  <Input
                    id={`footer-subheading-${selectedSection.id}`}
                    value={c.subheading?.en ?? (typeof c.subheading === 'string' ? c.subheading : '')}
                    onChange={(e) => updateSectionContent(selectedSection.id, 'subheading', 'en', e.target.value)}
                    className="w-full min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                    placeholder={t('placeholder.footerSubheading')}
                  />
                </div>
              </div>
            </FormCard>

            <FormCard title={t('form.socialLinks')} subtitle={t('form.subtitleSocialLinks')}>
              <div className="space-y-3">
                {footerLinks.map((link: any, idx: number) => (
                  <div key={idx} className="flex items-center gap-2 p-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)]">
                    <Select
                      value={link.label || link.platform || 'LinkedIn'}
                      onChange={(value) => {
                        const newLinks = [...footerLinks]
                        newLinks[idx] = { ...newLinks[idx], label: value, platform: value }
                        updateProfile((p: any) => ({ ...p, contactLinks: newLinks }))
                        updateSectionContentRaw(selectedSection.id, 'links', newLinks)
                      }}
                      className="w-32"
                      options={[
                        { value: 'LinkedIn', label: t('social.linkedin') },
                        { value: 'GitHub', label: t('social.github') },
                        { value: 'Twitter', label: t('social.twitter') },
                        { value: 'Instagram', label: t('social.instagram') },
                        { value: 'Facebook', label: t('social.facebook') },
                        { value: 'Email', label: t('social.email') },
                        { value: 'WhatsApp', label: t('social.whatsapp') },
                        { value: 'YouTube', label: t('social.youtube') },
                        { value: 'TikTok', label: t('social.tiktok') },
                        { value: 'Website', label: t('social.website') },
                      ]}
                    />
                    <Input
                      value={link.url || ''}
                      onChange={(e) => {
                        const newLinks = [...footerLinks]
                        newLinks[idx] = { ...newLinks[idx], url: e.target.value }
                        updateProfile((p: any) => ({ ...p, contactLinks: newLinks }))
                        updateSectionContentRaw(selectedSection.id, 'links', newLinks)
                      }}
                      placeholder={t('placeholder.emailOrUrl')}
                      className="flex-1 min-h-[44px] h-[44px] text-[15px] px-[12px] py-[10px]"
                    />
                    <button
                      aria-label={t('common.removeLink')}
                      onClick={async () => {
                        const ok = await confirm({
                          title: t('confirm.removeLinkTitle'),
                          message: t('confirm.removeLinkMessage'),
                          confirmLabel: t('confirm.confirm'),
                          cancelLabel: t('confirm.cancel'),
                          destructive: true,
                        })
                        if (!ok) return
                        const newLinks = footerLinks.filter((_: any, i: number) => i !== idx)
                        updateProfile((p: any) => ({ ...p, contactLinks: newLinks }))
                        updateSectionContentRaw(selectedSection.id, 'links', newLinks)
                      }}
                      className="p-2 text-[var(--color-danger)] hover:opacity-80 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] rounded-md"
                      title={t('common.removeLink')}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                {footerLinks.length === 0 && (
                  <p className="text-xs text-[var(--color-text-muted)] text-center py-4 border border-dashed rounded-lg border-[var(--color-border)]">
                    {t('empty.links')}
                  </p>
                )}
                <AddActionCard
                  onClick={() => {
                    const newLinks = [...footerLinks, { label: 'LinkedIn', url: '' }]
                    updateProfile((p: any) => ({ ...p, contactLinks: newLinks }))
                    updateSectionContentRaw(selectedSection.id, 'links', newLinks)
                  }}
                  label={t('actions.addSocialLink')}
                />
              </div>
            </FormCard>
          </div>
        )

      case 'testimonials':
        return (
          <TestimonialsEditor
            sectionId={selectedSection.id}
            content={c}
            updateSectionContent={updateSectionContent}
            updateSectionContentRaw={updateSectionContentRaw}
            FormCard={FormCard}
            ItemCard={ItemCard}
            AddActionCard={AddActionCard}
            IconPicker={IconPicker}
          />
        )

      case 'clients':
        return (
          <ClientsEditor
            sectionId={selectedSection.id}
            content={c}
            updateSectionContent={updateSectionContent}
            updateSectionContentRaw={updateSectionContentRaw}
            FormCard={FormCard}
            ItemCard={ItemCard}
            AddActionCard={AddActionCard}
            IconPicker={IconPicker}
          />
        )

      case 'gallery':
        return (
          <GalleryEditor
            sectionId={selectedSection.id}
            content={c}
            updateSectionContent={updateSectionContent}
            updateSectionContentRaw={updateSectionContentRaw}
            FormCard={FormCard}
            ItemCard={ItemCard}
            AddActionCard={AddActionCard}
            IconPicker={IconPicker}
            ImagePositionControl={ImagePositionControl}
          />
        )

      case 'files':
        return (
          <FilesEditor
            sectionId={selectedSection.id}
            content={c}
            updateSectionContent={updateSectionContent}
            updateSectionContentRaw={updateSectionContentRaw}
            FormCard={FormCard}
            ItemCard={ItemCard}
            AddActionCard={AddActionCard}
            IconPicker={IconPicker}
          />
        )

      case 'contact':
        return (
          <ContactEditor
            sectionId={selectedSection.id}
            content={c}
            updateSectionContent={updateSectionContent}
            updateSectionContentRaw={updateSectionContentRaw}
            FormCard={FormCard}
            ItemCard={ItemCard}
            AddActionCard={AddActionCard}
            IconPicker={IconPicker}
          />
        )

      case 'education':
        return (
          <EducationEditor
            sectionId={selectedSection.id}
            content={c}
            updateSectionContent={updateSectionContent}
            updateSectionContentRaw={updateSectionContentRaw}
            FormCard={FormCard}
            ItemCard={ItemCard}
            AddActionCard={AddActionCard}
            IconPicker={IconPicker}
            ImagePositionControl={ImagePositionControl}
            uploadImage={uploadImage}
            isUploading={isUploading}
            uploadPercent={uploadPercent}
            showEn={showEn}
            showAr={showAr}
          />
        )

      case 'custom':
        return (
          <CustomEditor
            sectionId={selectedSection.id}
            content={c}
            updateSectionContent={updateSectionContent}
            updateSectionContentRaw={updateSectionContentRaw}
            FormCard={FormCard}
            ItemCard={ItemCard}
            AddActionCard={AddActionCard}
            IconPicker={IconPicker}
            ImagePositionControl={ImagePositionControl}
            uploadImage={uploadImage}
            isUploading={isUploading}
            uploadPercent={uploadPercent}
            showEn={showEn}
            showAr={showAr}
          />
        )

      default:
        return (
          <div className="text-xs text-[var(--color-text-muted)]">
            Select a section from the left panel to configure its specific fields.
          </div>
        )
    }
  }

  const publishBusy = publishState === 'publishing' || publishState === 'unpublishing'
  const publishDone = publishState === 'published' || publishState === 'unpublished'
  const publishLabel = publishBusy
    ? publishState === 'unpublishing'
      ? L.unpublishing
      : L.publishing
    : publishDone
      ? publishState === 'unpublished'
        ? L.unpublished
        : L.published
      : profile.status === 'PUBLISHED'
        ? L.unpublish
        : L.publish

  // Canvas preview mode. On a real phone (<768px) the device switcher is
  // hidden, so we always show the mobile frame — otherwise the "desktop" mode
  // would render a 1080px scaled frame (desktop layout) on a phone screen.
  const effectivePreviewMode: 'desktop' | 'mobile' = isMobileViewport ? 'mobile' : previewMode

  return (
    <div lang={locale} dir={dir} className={`builder-root flex h-[100dvh] w-full max-w-[100vw] flex-col overflow-hidden overflow-x-hidden bg-[var(--color-page)] select-none ${builderDarkMode ? 'dark' : ''}`} data-theme={builderDarkMode ? 'dark' : 'light'}>
      {/* FREE plan upgrade banner — sticky at the very top for free users */}
      {isFreePlan && (
        <div
          className="flex shrink-0 items-center justify-center gap-2 px-3 py-2 text-center text-xs font-bold sticky top-0 z-40"
          style={{ backgroundColor: 'var(--color-primary)', color: 'var(--on-primary)' }}
          role="note"
          aria-label={t('banner.upgradeAria')}
        >
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{t('banner.freePlanNotice')}</span>
          <a
            href={upgradeHref}
            target={hasWhatsapp ? '_blank' : undefined}
            rel={hasWhatsapp ? 'noreferrer' : undefined}
            className="shrink-0 rounded-full bg-[var(--color-surface)] px-3 py-1 text-[11px] font-bold text-[var(--color-text-primary)] hover:opacity-90 transition-opacity min-h-[32px] inline-flex items-center"
          >
            {t('banner.upgradeNow')}
          </a>
        </div>
      )}
      {conflict && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-[var(--color-surface)] rounded-xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="p-5 space-y-3">
              <h2 className="text-base font-bold text-[var(--color-text-primary)]">
                {t('conflict.title')}
              </h2>
              <p className="text-sm text-[var(--color-text-secondary)]">
                {t('conflict.message')}
              </p>
              <div className="flex gap-2 pt-1">
                <Button variant="secondary" className="flex-1" onClick={handleConflictReload}>
                  {t('conflict.reload')}
                </Button>
                <Button variant="primary" className="flex-1" onClick={handleConflictOverwrite}>
                  {t('conflict.overwrite')}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
      <TemplatePickerModal
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        currentTemplate={resolveTemplateId(profile?.appearance?.template)}
        previewTemplateId={previewTemplateId}
        onPreview={setPreviewTemplateId}
        onApply={handleApplyTemplate}
        isFreePlan={isFreePlan}
        applying={applyingTemplate}
        upgradeHref={upgradeHref}
      />
      <CvImportModal
        open={cvImportOpen}
        onClose={() => setCvImportOpen(false)}
        profile={profile}
        externalProcessing={cvExternalProcessing}
        isDirty={isDirty}
        saving={saveStatus === 'saving'}
        onApplied={handleCvApplied}
      />
      {previewTemplateId && !templateModalOpen && (
        <div className="fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium text-[var(--color-text-primary)] shadow-lg">
          <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
          <span className="truncate">
            {t('templates.previewBadge')} · {t(previewTemplateId === 'editorial-marketing' ? 'templates.editorial' : 'templates.classic')}
          </span>
          <button
            type="button"
            onClick={() => setPreviewTemplateId(null)}
            className="shrink-0 rounded-full border border-[var(--color-border)] px-2 py-0.5 text-[11px] font-semibold hover:bg-[var(--color-surface-secondary)]"
          >
            {t('templates.exitPreview')}
          </button>
        </div>
      )}
      {/* ─────────────────────────────────────────────────────────────
          1. TOP BAR (Height: 52px, border-b, bg white / dark card)
      ────────────────────────────────────────────────────────────── */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-1.5 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 sm:px-4 z-30 max-w-[100vw]">
        {/* Left: mobile nav toggle + brand title */}
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <button
            onClick={() => setLeftDrawerOpen(true)}
            className="md:hidden flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer"
            aria-label={t('topbar.openNavigation')}
            aria-controls="builder-mobile-nav"
            aria-expanded={leftDrawerOpen}
          >
            <Menu className="h-5 w-5" />
          </button>
          <h1 className="truncate text-xs sm:text-sm font-semibold tracking-tight text-[var(--color-text-primary)]">
            {L.builderTitle}
          </h1>
          <div
            className="hidden md:flex items-center gap-0.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-0.5"
            role="group"
            aria-label={t('labels.navigation')}
          >
            <button
              type="button"
              onClick={() => setLeftPanelCollapsed((v) => !v)}
              aria-expanded={!leftPanelCollapsed}
              aria-controls="builder-left-panel"
              aria-label={leftPanelCollapsed ? t('labels.openSections') : t('labels.closeSections')}
              title={leftPanelCollapsed ? t('labels.openSections') : t('labels.closeSections')}
              className="flex h-9 w-9 min-h-[36px] min-w-[36px] items-center justify-center rounded-md text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer"
            >
              {leftPanelCollapsed ? (
                <PanelLeftOpen className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setRightPanelCollapsed((v) => !v)}
              aria-expanded={!rightPanelCollapsed}
              aria-controls="builder-right-panel"
              aria-label={rightPanelCollapsed ? t('labels.openEditor') : t('labels.closeEditor')}
              title={rightPanelCollapsed ? t('labels.openEditor') : t('labels.closeEditor')}
              className="flex h-9 w-9 min-h-[36px] min-w-[36px] items-center justify-center rounded-md text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer"
            >
              {rightPanelCollapsed ? (
                <PanelRightOpen className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
              ) : (
                <PanelRightClose className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Center (md+): undo/redo + save status */}
        <div className="hidden md:flex items-center gap-3">
          <div className="flex items-center gap-0.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-0.5">
            <button
              type="button"
              title={t('topbar.undo')}
              onClick={handleUndo}
              className="p-1 rounded text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface)] transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title={t('topbar.redo')}
              onClick={handleRedo}
              className="p-1 rounded text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface)] transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            {saveStatus === 'saving' ? (
              <span className="inline-flex items-center gap-1 text-[var(--color-primary)]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span className="text-[11px] font-medium">{L.saveSaving}</span>
              </span>
            ) : isDirty ? (
              <span className="inline-flex items-center gap-1.5 text-[var(--color-text-muted)]">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                <span className="text-[11px] font-medium">{L.unsaved}</span>
              </span>
            ) : saveStatus === 'saved' ? (
              <span className="inline-flex items-center gap-1 text-[var(--color-success)]">
                <CheckCircle className="h-3.5 w-3.5" />
                <span className="text-[11px] font-medium">{L.saved}</span>
              </span>
            ) : saveStatus === 'error' ? (
              <span className="inline-flex items-center gap-1 text-[var(--color-danger)]">
                <AlertCircle className="h-3.5 w-3.5" />
                <span className="text-[11px] font-medium">{L.saveFailed}</span>
              </span>
            ) : null}
          </div>
        </div>

        {/* Right: device switcher + account + actions */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <AiConnectPanel serverUrl={mcpServerUrl} />

          <button
            onClick={() => setTemplateModalOpen(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-[var(--color-border)] bg-transparent px-2.5 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer"
            aria-label={t('templates.open')}
            title={t('templates.open')}
          >
            <LayoutTemplate className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('templates.open')}</span>
          </button>

          <div className="hidden md:flex items-center gap-0.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-0.5" aria-label={t('topbar.previewMode')}>
            <button
              onClick={() => setPreviewMode('desktop')}
              className={`flex h-9 w-9 min-h-[36px] min-w-[36px] items-center justify-center rounded-md transition-colors cursor-pointer ${
                previewMode === 'desktop'
                  ? 'bg-[var(--color-surface)] text-[var(--color-primary)] shadow-sm'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              }`}
              title={t('topbar.desktopView')}
              aria-label={t('topbar.desktopPreview')}
              aria-pressed={previewMode === 'desktop'}
            >
              <Monitor className="h-4 w-4" />
            </button>
            <button
              onClick={() => setPreviewMode('mobile')}
              className={`flex h-9 w-9 min-h-[36px] min-w-[36px] items-center justify-center rounded-md transition-colors cursor-pointer ${
                previewMode === 'mobile'
                  ? 'bg-[var(--color-surface)] text-[var(--color-primary)] shadow-sm'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              }`}
              title={t('topbar.mobileView')}
              aria-label={t('topbar.mobilePreview')}
              aria-pressed={previewMode === 'mobile'}
            >
              <Smartphone className="h-4 w-4" />
            </button>
          </div>

          {liveDisabled ? (
            <span
              title={t('topbar.saveFirst')}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-md border border-[var(--color-border)] bg-transparent px-2.5 text-xs font-medium text-[var(--color-text-muted)] opacity-50 cursor-not-allowed select-none"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('topbar.viewLive')}</span>
            </span>
          ) : (
            <a
              href={liveHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-md border border-[var(--color-border)] bg-transparent px-2.5 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)] hover:text-[var(--color-text-primary)] transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('topbar.viewLive')}</span>
            </a>
          )}

          <ProfileMenu
            displayName={profile.displayName || profile.username || 'User'}
            onToggleLocale={toggleLocale}
            dark={builderDarkMode}
            onToggleDark={() => setBuilderDarkMode(!builderDarkMode)}
            onLogout={handleLogout}
          />

          <NotificationBell />

          {/* Publish lives in the header on desktop; the mobile bottom bar
              carries its own Go Live / Save actions, so it is hidden there. */}
          <Button
            variant="primary"
            size="sm"
            className="hidden sm:inline-flex h-[36px] min-h-[36px] px-3 text-xs gap-1.5 font-medium"
            onClick={handlePublish}
            aria-label={profile.status === 'PUBLISHED' ? t('labels.unpublishAria') : t('labels.publishAria')}
          >
            <Globe className="h-4 w-4 shrink-0" />
            <span className="hidden lg:inline">{profile.status === 'PUBLISHED' ? t('labels.unpublish') : t('labels.publish')}</span>
          </Button>

          <button
            onClick={() => setRightSheetOpen(true)}
            className="md:hidden flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)] cursor-pointer"
            aria-label={t('topbar.openSettings')}
            aria-controls="builder-mobile-editor"
            aria-expanded={rightSheetOpen}
          >
            <Sliders className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          MAIN 3-PANEL BODY
      ────────────────────────────────────────────────────────────── */}
      <div className="flex flex-1 min-h-0 min-w-0 overflow-hidden overflow-x-hidden relative">
        {/* ─────────────────────────────────────────────────────────────
            2. LEFT PANEL (~200px, pill tabs: Sections / Pages)
            Desktop on md+ (≥768px). Slide-over drawer on mobile.
        ────────────────────────────────────────────────────────────── */}
        {/* Desktop sidebar */}
        {!leftPanelCollapsed && (
          <aside
            id="builder-left-panel"
            className={`hidden md:flex ${leftPanelW == null ? 'w-[200px]' : ''} relative shrink-0 flex-col border-e border-[var(--color-border)] bg-[var(--color-surface-secondary)] overflow-hidden`}
            style={effLeftPanelW == null ? undefined : { width: effLeftPanelW, minWidth: effLeftPanelW }}
          >
            {renderLeftPanelContent()}
            <PanelResizeHandle
              edge="end"
              label={t('labels.resizeSections')}
              current={effLeftPanelW}
              fallback={200}
              min={140}
              max={480}
              otherWidth={rightPanelCollapsed ? 0 : (rightPanelW ?? 470)}
              dir={dir}
              onChange={setLeftPanelW}
              onCommit={(w) => persistPanelW('ph-builder-left-w', w)}
            />
          </aside>
        )}

        {/* Mobile slide-over drawer */}
        {leftDrawerOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <div className="fixed inset-0 bg-black/50" onClick={() => setLeftDrawerOpen(false)} />
            <div className="relative w-72 max-w-[80vw] bg-[var(--color-surface-secondary)] shadow-2xl flex flex-col h-full z-10" id="builder-mobile-nav" role="dialog" aria-modal="true" aria-label={t('topbar.sectionsAndPages')}>
              <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--color-border)]">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">{L.navigation}</span>
                <button onClick={() => setLeftDrawerOpen(false)} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]" aria-label={t('topbar.closeNavigation')}>
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-hidden flex flex-col">
                {renderLeftPanelContent()}
              </div>
            </div>
          </div>
        )}

        {/* ─────────────────────────────────────────────────────────────
            3. CENTER CANVAS (full width on mobile, framed on md+)
        ────────────────────────────────────────────────────────────── */}
        <main className="flex-1 min-h-0 min-w-0 max-w-[100vw] bg-[var(--color-page)] relative overflow-hidden overflow-x-hidden flex items-center justify-center p-2 md:p-4">
          {isFreePlan && (
            <div className="pointer-events-none absolute inset-x-3 top-2 z-10 flex justify-center">
              <p className="rounded-full bg-[var(--color-warning)] px-3 py-1 text-center text-[11px] font-semibold text-[var(--on-warning)] shadow-md">
                {t('preview.freeNotice')}
              </p>
            </div>
          )}
          <div
            className={`transition-all duration-300 ease-in-out bg-[var(--color-surface)] overflow-hidden flex flex-col max-w-full ${
              effectivePreviewMode === 'mobile'
                ? 'w-full h-full min-h-0 min-w-0 items-center justify-center bg-transparent shadow-none border-0'
                : 'w-full h-full max-w-[1080px] min-w-0 rounded-[12px] shadow-md border border-black/5 dark:border-white/10'
            }`}
          >
            {effectivePreviewMode === 'mobile' ? (
              <div className="w-[375px] max-w-full h-full max-h-full mx-auto overflow-hidden rounded-[2.5rem] border-4 border-gray-800 shadow-2xl bg-white flex flex-col">
                <div className="h-5 w-full bg-gray-800 flex items-center justify-center shrink-0">
                  <div className="h-3 w-20 bg-black/60 rounded-full" />
                </div>
                {/* Inline, container-query-scaled preview: the template's
                    `cq-md:`/`cq-lg:` variants resolve against this 375px box, so
                    it renders the real mobile layout live — no iframe, no
                    save/reload required. */}
                <div className="flex-1 min-h-0">
                  <LivePreview
                    profile={stablePreviewProfile}
                    isFree={isFreePlan}
                    onThemeChange={handlePreviewThemeChange}
                    templateOverride={previewTemplateId}
                    onInlineEdit={handleInlineEdit}
                  />
                </div>
              </div>
            ) : (
              <div className="flex-1 w-full min-h-0 overflow-hidden relative">
                {activePage !== 'home' && editingProjectPage && !selectedSection ? (
                  <ProjectPagePreview
                    profile={profile}
                    projectPage={editingProjectPage}
                    templateOverride={previewTemplateId}
                    htmlProfile={stablePreviewProfile}
                  />
                ) : (
                  <LivePreview
                    profile={stablePreviewProfile}
                    isFree={isFreePlan}
                    onThemeChange={handlePreviewThemeChange}
                    templateOverride={previewTemplateId}
                    onInlineEdit={handleInlineEdit}
                  />
                )}
              </div>
            )}
          </div>
        </main>

        {/* ─────────────────────────────────────────────────────────────
            4. RIGHT PANEL (~470px on md+, bottom sheet on mobile)
        ────────────────────────────────────────────────────────────── */}
        {/* Desktop sidebar */}
        {!rightPanelCollapsed && (
          <aside
            id="builder-right-panel"
            className={`hidden md:flex ${rightPanelW == null ? 'w-[320px] lg:w-[470px] lg:min-w-[470px]' : ''} relative min-w-0 shrink-0 flex-col border-s border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden`}
            style={effRightPanelW == null ? undefined : { width: effRightPanelW, minWidth: effRightPanelW }}
          >
            <PanelResizeHandle
              edge="start"
              label={t('labels.resizeEditor')}
              current={effRightPanelW}
              fallback={470}
              min={280}
              max={760}
              otherWidth={leftPanelCollapsed ? 0 : (leftPanelW ?? 200)}
              dir={dir}
              onChange={setRightPanelW}
              onCommit={(w) => persistPanelW('ph-builder-right-w', w)}
            />
            {/* Only mount the desktop panel while the mobile sheet is closed:
                the sheet renders the same form, so mounting both at once would
                duplicate every field id in the document. */}
            {!rightSheetOpen && renderRightPanelWrapper()}
          </aside>
        )}

        {/* Mobile bottom sheet */}
        {rightSheetOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex flex-col justify-end">
            <div className="fixed inset-0 bg-black/50" onClick={() => setRightSheetOpen(false)} />
            <div className="relative w-full max-w-[100vw] max-h-[85dvh] bg-[var(--color-surface)] rounded-t-2xl shadow-2xl flex flex-col z-10 overflow-hidden overflow-x-hidden" id="builder-mobile-editor" role="dialog" aria-modal="true" aria-label={t('topbar.editPanel')}>
              <div className="h-1.5 w-10 bg-gray-300 dark:bg-gray-600 rounded-full mx-auto my-2 shrink-0" />
              <div className="flex-1 min-w-0 overflow-hidden flex flex-col">
                {renderRightPanelWrapper(() => setRightSheetOpen(false))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          5. MOBILE BOTTOM TAB BAR (<md only): Sections / Edit / Preview / Publish
      ────────────────────────────────────────────────────────────── */}
      <nav
        className="md:hidden shrink-0 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-2 z-30"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
        aria-label={L.navigation}
      >
        <div className="grid grid-cols-4 gap-1">
          <button
            type="button"
            onClick={() => {
              setRightSheetOpen(false)
              setLeftDrawerOpen(true)
            }}
            className="flex min-h-[56px] min-w-[44px] flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11px] font-semibold text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer"
            aria-label={L.openSections}
          >
            <Layout className="h-5 w-5 shrink-0" />
            <span>{L.sections}</span>
          </button>
          <button
            type="button"
            onClick={handleMobileSave}
            disabled={mobileSaveState === 'saving'}
            aria-busy={mobileSaveState === 'saving'}
            className={`flex min-h-[56px] min-w-[44px] flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11px] font-semibold text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer disabled:cursor-wait ${
              !isDirty && mobileSaveState === 'idle' ? 'opacity-60' : ''
            }`}
            aria-label={L.saveChanges}
          >
            {mobileSaveState === 'saving' ? (
              <Loader2 className="h-5 w-5 shrink-0 animate-spin" />
            ) : mobileSaveState === 'saved' ? (
              <CheckCircle className="h-5 w-5 shrink-0 text-[var(--color-success)]" />
            ) : (
              <Save className="h-5 w-5 shrink-0" />
            )}
            <span>
              {mobileSaveState === 'saving'
                ? L.saveSaving
                : mobileSaveState === 'saved'
                  ? L.savedChanges
                  : L.saveChanges}
            </span>
          </button>
          <button
            type="button"
            onClick={handleGoLive}
            className="flex min-h-[56px] min-w-[44px] flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11px] font-semibold text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer"
            aria-label={L.goLive}
          >
            <ExternalLink className="h-5 w-5 shrink-0" />
            <span>{L.goLive}</span>
          </button>
          <button
            type="button"
            onClick={handlePublish}
            disabled={publishBusy}
            aria-busy={publishBusy}
            className={`flex min-h-[56px] min-w-[44px] flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11px] font-semibold transition-colors ${
              publishDone
                ? 'text-[var(--color-success)]'
                : 'text-[var(--color-primary)] hover:bg-[var(--color-primary)]/10'
            } disabled:opacity-70 disabled:cursor-wait`}
            aria-label={
              publishBusy
                ? publishLabel
                : profile.status === 'PUBLISHED'
                  ? L.unpublishAria
                  : L.publishAria
            }
          >
            {publishBusy ? (
              <Loader2 className="h-5 w-5 shrink-0 animate-spin" />
            ) : publishDone ? (
              <CheckCircle className="h-5 w-5 shrink-0" />
            ) : (
              <Globe className="h-5 w-5 shrink-0" />
            )}
            <span>{publishLabel}</span>
          </button>
        </div>
      </nav>

      {CARD_DIAGNOSTICS_ENABLED ? (
        <ProjectCardDiagnostics
          card={diagnosticCard}
          profile={profile}
          isFree={isFreePlan}
          previewTemplateId={previewTemplateId}
          previewProfile={stablePreviewProfile}
          isDirty={isDirty}
          saveStatus={saveStatus}
          showPanel={CARD_DIAGNOSTICS_PANEL_VISIBLE}
        />
      ) : null}
    </div>
  )

  // Sub-component rendering Left Panel contents
  function renderLeftPanelContent() {
    return (
      <div className="flex flex-col h-full overflow-hidden">
        {/* Pill Tabs at Top - only show on home page */}
        {activePage === 'home' && (
          <div className="p-3 border-b border-[var(--color-border)] bg-transparent">
            <div role="tablist" aria-label={L.sections} className="flex rounded-full bg-[var(--color-surface-secondary)] p-1 border border-[var(--color-border)]/60">
              <button
                role="tab"
                aria-selected={leftTab === 'sections'}
                onClick={() => setLeftTab('sections')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-full transition-colors text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                  leftTab === 'sections'
                    ? 'bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-sm'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                {L.sections}
              </button>
              <button
                onClick={() => {
                  if (isFreePlan) {
                    toast('warning', t('sections.pagesLockedToast'), lockedToastAction)
                    return
                  }
                  setLeftTab('pages')
                }}
                title={isFreePlan ? t('sections.lockedPagesTitle') : undefined}
                role="tab"
                aria-selected={leftTab === 'pages' && !isFreePlan}
                className={`flex-1 py-1.5 min-h-[44px] text-xs font-semibold rounded-full transition-colors text-center flex items-center justify-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                  isFreePlan
                    ? 'cursor-not-allowed opacity-50 text-[var(--color-text-muted)]'
                    : 'cursor-pointer'
                } ${
                  leftTab === 'pages' && !isFreePlan
                    ? 'bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-sm'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                {isFreePlan && <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />}
                {L.pages}
              </button>
            </div>
          </div>
        )}

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5 scrollbar-thin">
          {activePage !== 'home' ? (
            <div className="space-y-3 pt-1">
              {/* Back to Home button */}
              <button
                onClick={() => {
                  setActivePage('home')
                  setSelectedSectionId(null)
                  setSelectedSectionType(null)
                }}
                className="w-full flex items-center gap-2 p-2.5 rounded-lg text-xs font-semibold text-[var(--color-primary)] hover:bg-[var(--color-primary)]/5 transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
                {t('sections.backToHome')}
              </button>

              {/* Active page card (highlighted) */}
              {editingProjectPage && (
                <div className="rounded-xl border border-[var(--color-primary)] bg-[var(--color-surface)] p-3 shadow-sm space-y-2">
                  <div className="aspect-[16/9] w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface-secondary)] flex items-center justify-center">
                    <FileText className="h-8 w-8 text-[var(--color-primary)] opacity-60" />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <div>
                      <p className="text-xs font-semibold text-[var(--color-text-primary)]">{editingProjectPage.title || t('common.untitled')}</p>
                      <p className="text-[10px] text-[var(--color-text-muted)] font-mono">/projects/{editingProjectPage.slug}</p>
                    </div>
                    <span className="rounded-full bg-[var(--color-primary)]/10 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-primary)]">
                      {t('sections.editing')}
                    </span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              {leftTab === 'sections' ? (
            <>
              <p className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                {t('sections.portfolioSections')}
              </p>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={sections.map((s: any) => s.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-1">
                    {sections.map((sec: any) => {
                      const isSelected = selectedSectionId === sec.id
                      const isLocked = isFreePlan && isSectionLockedForFree(sec.sectionType)
                      const isVisible = isSectionVisible(sec)
                      return (
                        <SortableSectionItem
                          key={sec.id}
                          sec={sec}
                          isSelected={isSelected}
                          isVisible={isVisible}
                          locked={isLocked}
                          onSelect={() => {
                            if (isLocked) {
                              showLockedToast()
                              return
                            }
                            handleSelectSection(sec)
                          }}
                          onToggleVisibility={(e) => toggleSectionVisibility(sec.id, e)}
                          onDuplicate={sec.sectionType === 'custom' ? () => duplicateCustomSection(sec) : undefined}
                          onDelete={
                            sec.sectionType === 'custom'
                              ? () => void deleteManagedSection(sec)
                              : undefined
                          }
                        />
                      )
                    })}
                  </div>
                </SortableContext>
              </DndContext>

              {isFreePlan ? (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => showLockedToast()}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--color-border)] px-3 py-2.5 text-xs font-semibold text-[var(--color-text-muted)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    {t('sections.lockedTitle')}
                  </button>
                </div>
              ) : (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={addCustomSection}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--color-border)] px-3 py-2.5 text-xs font-semibold text-[var(--color-primary)] transition-colors hover:border-[var(--color-primary)]/50 hover:bg-[var(--color-primary)]/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('actions.addSection')}
                </button>
                <div className="mt-2 grid grid-cols-3 gap-1">
                  {(['contact', 'gallery', 'files'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => addBaseSection(type)}
                      className="rounded-md border border-[var(--color-border)] px-1.5 py-1.5 text-[10px] font-semibold text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-primary)]/50 hover:text-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                    >
                      {t(`section.${type}`)}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={openCvImport}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-xs font-semibold text-[var(--color-primary)] transition-colors hover:border-[var(--color-primary)]/50 hover:bg-[var(--color-primary)]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('cv.open')}
                </button>
              </div>
              )}
            </>
          ) : (
            <div className="space-y-3 pt-1">
              <p className="px-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                {t('sections.sitePages')}
              </p>
              {/* Home Page Thumbnail Card */}
              <div
                onClick={() => {
                  setSelectedSectionId(null)
                  setSelectedSectionType(null)
                  setActivePage('home')
                }}
                className={`rounded-xl border p-3 shadow-sm space-y-2 cursor-pointer transition-all ${
                  activePage === 'home' && !selectedSectionId
                    ? 'border-[var(--color-primary)] bg-[var(--color-surface)]'
                    : 'border-[var(--color-border)] bg-white/60 dark:bg-white/5 hover:bg-white dark:hover:bg-white/10'
                }`}
              >
                <div className="aspect-[16/9] w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface-secondary)] flex flex-col p-1.5 overflow-hidden">
                  <div className="h-1.5 w-full bg-[var(--color-border)] rounded-full mb-1" />
                  <div className="h-5 w-full rounded bg-gradient-to-r from-blue-400 to-indigo-500 mb-1 opacity-70" />
                  <div className="grid grid-cols-2 gap-1 flex-1">
                    <div className="bg-white/80 dark:bg-white/10 rounded" />
                    <div className="bg-white/80 dark:bg-white/10 rounded" />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <div>
                    <p className="text-xs font-semibold text-[var(--color-text-primary)]">{t('sections.home')}</p>
                    <p className="text-[10px] text-[var(--color-text-muted)] font-mono">/</p>
                  </div>
                  <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    {t('common.live')}
                  </span>
                </div>
              </div>

              {/* Standalone Project Pages — locked behind subscription for FREE users */}
              {projectPages.filter((pp: any) => pp.showInProjects === false).map((pp: any) => {
                const isSelected = activePage === pp.id
                return (
                  <div
                    key={pp.id}
                    onClick={() => {
                      if (isFreePlan) {
                        showLockedToast()
                        return
                      }
                      handleSelectProjectPage(pp)
                    }}
                    title={isFreePlan ? t('sections.lockedTitle') : undefined}
                    className={`group flex items-center justify-between p-2.5 rounded-lg border transition-all ${
                      isFreePlan
                        ? 'opacity-50 cursor-not-allowed border-transparent'
                        : 'cursor-pointer'
                    } ${
                      isSelected && !isFreePlan
                        ? 'bg-[var(--color-surface)] border-[var(--color-primary)] shadow-sm text-[var(--color-primary)] font-semibold'
                        : 'border-transparent bg-white/60 dark:bg-white/5 hover:bg-white dark:hover:bg-white/10 hover:border-[var(--color-border)] text-[var(--color-text-primary)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      {isFreePlan ? (
                        <Lock className="h-3.5 w-3.5 text-[var(--color-text-muted)] shrink-0" aria-hidden="true" />
                      ) : (
                        <FileText className="h-3.5 w-3.5 text-[var(--color-text-muted)] opacity-60 group-hover:opacity-100 shrink-0" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="text-xs truncate">{pp.title || t('common.untitled')}</span>
                          <span className="shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold bg-[var(--color-surface-secondary)] text-[var(--color-text-muted)]">
                            {t('projectManager.pageBadge')}
                          </span>
                        </div>
                        <span className="text-[10px] text-[var(--color-text-muted)] font-mono">/projects/{pp.slug}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {pp.isPublished && (
                        <span className="rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-600 dark:text-emerald-400 me-1">
                          {t('common.live')}
                        </span>
                      )}
                      {pp.showInProjects === false && !linkedPageSlugs.has(pp.slug) && (
                        <span
                          title={t('sections.notLinkedTooltip')}
                          className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-amber-600 dark:text-amber-400 me-1"
                        >
                          <AlertTriangle className="h-3 w-3" />
                          {t('sections.notLinked')}
                        </span>
                      )}
                      {!isFreePlan && profile.status === 'PUBLISHED' && isRealSlug(pp.slug) && pp.isPublished !== false && (
                        <a
                          href={`/u/${profile.username}/projects/${pp.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="p-1 rounded text-[var(--color-text-muted)] hover:text-[var(--color-primary)] transition-colors"
                          title={t('common.viewPage')}
                          aria-label={t('common.viewPage')}
                        >
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDeleteProjectPage(pp.id)
                        }}
                        className="p-1 rounded text-[var(--color-text-muted)] hover:text-[var(--color-danger)] opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity"
                        title={t('common.delete')}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )
              })}

              {projectPages.filter((pp: any) => pp.showInProjects === false).length === 0 && (
                <p className="rounded-lg border border-dashed border-[var(--color-border)] p-4 text-center text-xs text-[var(--color-text-muted)]">
                  {locale === 'ar' ? 'لا توجد صفحات مضافة بعد. أنشئ صفحة جديدة أدناه.' : 'No pages added yet. Create a new page below.'}
                </p>
              )}

              {/* New Project Page Button — locked for FREE users */}
              <button
                onClick={() => {
                  if (isFreePlan) {
                    showLockedToast()
                    return
                  }
                  handleCreateProjectPage()
                }}
                disabled={creatingProjectPage}
                title={isFreePlan ? t('sections.lockedTitle') : undefined}
                className="w-full flex items-center justify-center gap-1.5 py-2 min-h-[44px] text-[11px] font-semibold text-[var(--color-primary)] border border-dashed border-[var(--color-primary)]/40 rounded-lg hover:bg-[var(--color-primary)]/5 transition-colors cursor-pointer disabled:opacity-50"
              >
                {creatingProjectPage ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                {creatingProjectPage ? t('sections.creating') : t('sections.newProjectPage')}
              </button>
            </div>
          )}
            </>
          )}
        </div>

        {/* Bottom Theme & Global Styles shortcut - only on home page */}
        {activePage === 'home' && (
          <div className="p-3 border-t border-[var(--color-border)] bg-transparent mt-auto space-y-2">
            <div className="flex items-center gap-2 px-1">
              <div className="h-px flex-1 bg-[var(--color-border)]" />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                {t('sections.insights')}
              </span>
              <div className="h-px flex-1 bg-[var(--color-border)]" />
            </div>
            {isFreePlan ? (
              <button
                type="button"
                onClick={showLockedToast}
                title={t('sections.lockedTitle')}
                className="w-full flex min-h-[44px] items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-not-allowed opacity-50 bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-secondary)]"
              >
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('sections.analytics')}</span>
              </button>
            ) : (
              <Link
                href="/profile/builder/analytics"
                className="w-full flex min-h-[44px] items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-primary)]"
              >
                <BarChart3 className="h-3.5 w-3.5" />
                <span>{t('sections.analytics')}</span>
              </Link>
            )}
            <button
              onClick={() => {
                setSelectedSectionId(null)
                setSelectedSectionType(null)
                if (window.innerWidth < 768) setRightSheetOpen(true)
              }}
              className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                selectedSectionId === null
                  ? 'bg-[var(--color-primary)] text-[var(--on-primary)] shadow-sm'
                  : 'bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-primary)]'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              <span>{t('sections.themeBioSettings')}</span>
            </button>
          </div>
        )}
      </div>
    )
  }

  // Sub-component wrapping Right Panel contents
  function renderRightPanelWrapper(onCloseMobile?: () => void) {
    const titleLabel = activePage !== 'home' && editingProjectPage && !selectedSection
      ? editingProjectPage.title || t('panel.projectPage')
      : selectedSection
        ? t(`section.${selectedSection.sectionType}`)
        : t('panel.themeBio')

    return (
      <div className="flex flex-col h-full overflow-hidden bg-[var(--color-surface-secondary)]">
        {/* Panel Header: "Edit | [Section Name]" */}
        <div className="flex h-[52px] shrink-0 items-center justify-between border-b border-[var(--color-border)] px-5 bg-[var(--color-surface)]">
          <div className="flex items-center gap-2 truncate">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              {t('panel.edit')}
            </span>
            <span className="text-xs text-[var(--color-text-muted)]">|</span>
            <span className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] truncate">
              {titleLabel}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {(selectedSectionId || activePage !== 'home') && (
              <button
                onClick={() => {
                  setSelectedSectionId(null)
                  setSelectedSectionType(null)
                  setActivePage('home')
                }}
                className="text-[11px] font-medium text-[var(--color-primary)] hover:underline flex items-center gap-1 cursor-pointer me-1"
                title={t('panel.theme')}
              >
                <Palette className="h-3 w-3" />
                <span className="hidden sm:inline">{t('panel.theme')}</span>
              </button>
            )}
            {onCloseMobile && (
              <button
                onClick={onCloseMobile}
                className="p-1 rounded text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Property Fields */}
        <div ref={rightPanelScrollRef} className="flex-1 overflow-y-auto p-5 sm:p-6 scrollbar-thin space-y-6">
          {renderRightPanelContent()}
        </div>

        {/* Fixed Bottom Save Button */}
        <div className="p-3 border-t border-[var(--color-border)] bg-transparent shrink-0">
          <div className="flex items-center justify-between gap-2 mb-2 px-1 text-xs min-h-[16px]">
            {isDirty ? (
              <span className="inline-flex items-center gap-1.5 text-[var(--color-text-muted)]">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                <span className="text-[11px] font-medium">{t('panel.unsavedChanges')}</span>
                {draftSavedAt ? (
                  <span className="text-[11px] opacity-70" title={t('panel.draftSavedTitle')}>
                    · {t('panel.draftSaved')}
                  </span>
                ) : null}
              </span>
            ) : saveStatus === 'saved' ? (
              <span className="inline-flex items-center gap-1 text-[var(--color-success)]">
                <Check className="h-3.5 w-3.5" />
                <span className="text-[11px] font-medium">{t('panel.saved')}</span>
              </span>
            ) : null}
          </div>
          <Button
            variant="primary"
            className="w-full h-10 gap-2 text-xs font-semibold shadow-sm cursor-pointer"
            onClick={() => handleSaveChanges()}
            disabled={saveStatus === 'saving'}
          >
            {saveStatus === 'saving' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{t('panel.savingChanges')}</span>
              </>
            ) : (
              <>
                <Check className="h-4 w-4" />
                <span>{t('panel.saveChanges')}</span>
              </>
            )}
          </Button>
        </div>
      </div>
    )
  }
}
