import type { CSSProperties } from 'react'
import { editorialPaletteVars } from '@/lib/portfolio-palette'

function safeFontName(value: unknown): string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9 +-]+$/.test(value.trim())) return ''
  const name = value.trim()
  return /^(inter|cairo)$/i.test(name) ? '' : name
}

/**
 * Resolve saved customer appearance into Editorial CSS custom properties.
 * Colour resolution is shared with Classic (`portfolio-palette.ts`) so the
 * Builder's palette applies to both templates; Editorial only supplies its own
 * fallback values for keys the customer has never saved.
 *
 * Used by both the portfolio homepage and the project-detail page.
 */
export function resolveEditorialAppearanceVars(appearance: Record<string, unknown>): CSSProperties {
  const customFont = safeFontName(appearance.font)
  return {
    ...editorialPaletteVars(appearance),
    '--emk-display': customFont
      ? `"${customFont}", var(--font-playfair), Georgia, "Noto Naskh Arabic", serif`
      : 'var(--font-playfair), Georgia, "Noto Naskh Arabic", serif',
    '--emk-body': customFont
      ? `"${customFont}", var(--font-sans), system-ui, sans-serif`
      : 'var(--font-sans), Inter, system-ui, sans-serif',
  } as CSSProperties
}
