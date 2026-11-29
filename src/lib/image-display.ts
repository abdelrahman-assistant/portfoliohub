import type { CSSProperties } from 'react'
import { sanitizeUrl } from '@/lib/urls'
import { portfolioImageUrl } from '@/lib/cloudinary'

/**
 * Per-image presentation settings.
 *
 * Stored with the image itself (section item / card content JSON — no DB
 * migration). The defaults reproduce the pre-existing rendering exactly:
 * a framed image, cover-cropped inside its own frame, the section's original
 * frame ratio, and a centred focal point.
 *
 * Legacy compatibility: profiles saved before per-image controls may still
 * carry the old portfolio-wide `appearance.imageDisplay` object. It is used
 * only as a fallback for images that have no per-image value, so an existing
 * portfolio keeps its saved look instead of silently changing.
 */
export type ImageFit = 'cover' | 'contain'
export type ImageAspect = 'auto' | '16:9' | '4:3' | '1:1' | '3:4' | '9:16'
export type ImageDisplayMode = 'image' | 'framed'
export type ImageFocalPoint = { x: number; y: number }

export type ImageDisplay = {
  mode: ImageDisplayMode
  fit: ImageFit
  aspect: ImageAspect
  position: ImageFocalPoint
}

export const IMAGE_ASPECTS: ImageAspect[] = ['auto', '16:9', '4:3', '1:1', '3:4', '9:16']

export const DEFAULT_IMAGE_DISPLAY: ImageDisplay = {
  mode: 'framed',
  fit: 'cover',
  aspect: 'auto',
  position: { x: 50, y: 50 },
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function normalizeImageFit(value: unknown): ImageFit {
  return value === 'contain' ? 'contain' : 'cover'
}

export function parseImageFit(value: unknown): ImageFit | undefined {
  return value === 'cover' || value === 'contain' ? value : undefined
}

export function normalizeImageAspect(value: unknown): ImageAspect {
  return typeof value === 'string' && (IMAGE_ASPECTS as string[]).includes(value)
    ? (value as ImageAspect)
    : 'auto'
}

export function normalizeImagePosition(value: unknown): ImageFocalPoint {
  const source = (value ?? {}) as { x?: unknown; y?: unknown }
  const x = Number(source.x)
  const y = Number(source.y)
  return {
    x: Number.isFinite(x) ? Math.min(100, Math.max(0, x)) : 50,
    y: Number.isFinite(y) ? Math.min(100, Math.max(0, y)) : 50,
  }
}

export function normalizeImageMode(value: unknown): ImageDisplayMode {
  return value === 'image' ? 'image' : 'framed'
}

function normalizeImageDisplayRaw(raw: unknown): ImageDisplay {
  const source = isPlainObject(raw) ? raw : {}
  return {
    mode: normalizeImageMode(source.mode),
    fit: normalizeImageFit(source.fit),
    aspect: normalizeImageAspect(source.aspect),
    position: normalizeImagePosition(source.position),
  }
}

function hasImageDisplayValue(value: unknown): boolean {
  if (!isPlainObject(value)) return false
  return ['mode', 'fit', 'aspect', 'position'].some((key) => value[key] !== undefined)
}

/**
 * Resolve one image's settings.
 *
 * `source` is the image's own record (item, card meta, section content…).
 * `legacy` is the old portfolio-wide appearance object, used only when the
 * image itself has no per-image value. Per-image fields always win.
 */
function legacyImageDisplayValue(value: unknown): unknown {
  if (!isPlainObject(value)) return undefined
  if (hasImageDisplayValue(value.imageDisplay)) return value.imageDisplay
  if (hasImageDisplayValue(value)) return value
  return undefined
}

export function resolveImageDisplay(source: unknown, legacy?: unknown): ImageDisplay {
  if (isPlainObject(source) && hasImageDisplayValue(source.imageDisplay)) {
    return normalizeImageDisplayRaw(source.imageDisplay)
  }

  const raw = isPlainObject(source) ? source : {}
  const flat: Record<string, unknown> = {}
  for (const key of ['mode', 'fit', 'aspect', 'position'] as const) {
    if (raw[key] !== undefined) flat[key] = raw[key]
  }
  // Legacy project-card fields keep working when no per-image object exists.
  if (raw.imageFit !== undefined) flat.fit = raw.imageFit
  if (raw.imageAspect !== undefined) flat.aspect = raw.imageAspect
  if (raw.imagePosition !== undefined) flat.position = raw.imagePosition

  const legacyValue = legacyImageDisplayValue(legacy)
  const base = legacyValue ? normalizeImageDisplayRaw(legacyValue) : { ...DEFAULT_IMAGE_DISPLAY }
  return normalizeImageDisplayRaw({ ...base, ...flat })
}

/** True only when the image itself carries a per-image setting. */
export function hasPerImageDisplay(source: unknown): boolean {
  return isPlainObject(source) && hasImageDisplayValue(source.imageDisplay)
}

/** `image` mode means the image itself is shown with no card/frame chrome. */
export function isImageOnlyDisplay(display: ImageDisplay): boolean {
  return display.mode === 'image'
}

/** CSS aspect-ratio value; `auto` keeps the section's own frame. */
export function imageAspectRatio(aspect: unknown): string | undefined {
  const normalized = normalizeImageAspect(aspect)
  return normalized === 'auto' ? undefined : normalized.replace(':', ' / ')
}

/** Inline `object-fit` / `object-position`; never stretches the source image. */
export function imageObjectStyle(display: ImageDisplay): CSSProperties {
  return {
    objectFit: display.mode === 'image' ? 'contain' : display.fit,
    objectPosition: `${display.position.x}% ${display.position.y}%`,
  }
}

/** Inline frame ratio for framed images; `auto` keeps their existing CSS. */
export function imageFrameStyle(display: ImageDisplay): CSSProperties {
  const ratio = imageAspectRatio(display.aspect)
  return ratio ? { aspectRatio: ratio } : {}
}

export function imageBackgroundStyle(display: ImageDisplay, position?: unknown): CSSProperties {
  const point = position == null ? display.position : normalizeImagePosition(position)
  return {
    backgroundSize: display.mode === 'image' || display.fit === 'contain' ? 'contain' : 'cover',
    backgroundPosition: `${point.x}% ${point.y}%`,
    backgroundRepeat: 'no-repeat',
  }
}

/**
 * Avatar/logo/image source resolver. Returns '' for missing or unsafe values
 * (so callers render no empty frame) and applies delivery transforms only to
 * Cloudinary-hosted URLs.
 */
export function resolvePortfolioImageSrc(value: unknown, width: number): string {
  const clean = sanitizeUrl(value)
  if (!clean) return ''
  return portfolioImageUrl(clean, width)
}
