'use client'

import { Image as ImageIcon } from 'lucide-react'
import {
  IMAGE_ASPECTS,
  normalizeImageAspect,
  normalizeImageFit,
  normalizeImageMode,
  normalizeImagePosition,
  type ImageDisplay,
} from '@/lib/image-display'
import { useBuilderI18n } from '../i18n/BuilderI18nContext'
import { Select } from './Select'

type ImageDisplayPatch = Partial<Pick<ImageDisplay, 'mode' | 'fit' | 'aspect' | 'position'>>

function optionButtonClass(active: boolean) {
  return `inline-flex min-h-[40px] items-center justify-center rounded-md border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
    active
      ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-primary)]'
      : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-black/5 dark:hover:bg-white/5'
  }`
}

/**
 * Per-image display editor. Each image keeps its own settings; nothing here
 * reads or writes the old portfolio-wide `appearance.imageDisplay`.
 */
export function ImageDisplayControl({
  value,
  onChange,
  idPrefix,
}: {
  value?: Partial<ImageDisplay> | null
  onChange: (next: ImageDisplay) => void
  idPrefix: string
}) {
  const { t } = useBuilderI18n()
  const mode = normalizeImageMode(value?.mode)
  const fit = normalizeImageFit(value?.fit)
  const aspect = normalizeImageAspect(value?.aspect)
  const position = normalizeImagePosition(value?.position)

  const update = (patch: ImageDisplayPatch) => {
    onChange({
      mode: normalizeImageMode(patch.mode ?? mode),
      fit: normalizeImageFit(patch.fit ?? fit),
      aspect: normalizeImageAspect(patch.aspect ?? aspect),
      position: normalizeImagePosition(patch.position ?? position),
    })
  }

  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-3">
      <div className="mb-2 flex items-center gap-1.5">
        <ImageIcon className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
        <p className="text-[11px] font-semibold text-[var(--color-text-secondary)]">
          {t('field.imageDisplay')}
        </p>
      </div>

      <div>
        <span className="text-[11px] font-medium text-[var(--color-text-muted)]">
          {t('field.imageMode')}
        </span>
        <div role="group" aria-label={t('field.imageMode')} className="mt-1 grid grid-cols-2 gap-2">
          {(['image', 'framed'] as const).map((nextMode) => (
            <button
              key={nextMode}
              type="button"
              aria-pressed={mode === nextMode}
              onClick={() => update({ mode: nextMode })}
              className={optionButtonClass(mode === nextMode)}
            >
              {nextMode === 'image' ? t('field.imageOnly') : t('field.imageFramed')}
            </button>
          ))}
        </div>
      </div>

      {mode === 'framed' && (
        <>
          <div className="mt-3">
            <span className="text-[11px] font-medium text-[var(--color-text-muted)]">
              {t('field.imageFit')}
            </span>
            <div role="group" aria-label={t('field.imageFit')} className="mt-1 grid grid-cols-2 gap-2">
              {(['contain', 'cover'] as const).map((nextFit) => (
                <button
                  key={nextFit}
                  type="button"
                  aria-pressed={fit === nextFit}
                  onClick={() => update({ fit: nextFit })}
                  className={optionButtonClass(fit === nextFit)}
                >
                  {nextFit === 'contain' ? t('field.imageFitContain') : t('field.imageFitCover')}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-[var(--color-text-muted)]">
              {fit === 'contain' ? t('field.imageFitContainHint') : t('field.imageFitCoverHint')}
            </p>
          </div>
        </>
      )}

      {mode === 'framed' && (
        <div className="mt-3">
          <label htmlFor={`${idPrefix}-aspect`} className="text-[11px] font-medium text-[var(--color-text-muted)]">
            {t('field.imageAspectRatio')}
          </label>
          <Select
            id={`${idPrefix}-aspect`}
            className="mt-1"
            value={aspect}
            onChange={(next) => update({ aspect: normalizeImageAspect(next) })}
            options={IMAGE_ASPECTS.map((value) => ({ value, label: t(`aspect.${value}`) }))}
          />
        </div>
      )}

      <p className="mt-2 text-[10px] leading-relaxed text-[var(--color-text-muted)]">
        {t('field.imageDisplayHint')}
      </p>
    </div>
  )
}

export default ImageDisplayControl
