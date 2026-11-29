import type { CSSProperties } from 'react'

/**
 * Single source of truth for the owner-selected portfolio palette.
 *
 * The Builder writes these nine colour keys into `appearance`; both templates
 * and both public detail views must resolve them through this module so a
 * selected colour can never be replaced by a template-specific literal.
 */
export type PortfolioThemeMode = 'light' | 'dark'

export type PortfolioPalette = {
  primary: string
  accent: string
  outline: string
  bg: string
  card: string
  text: string
  muted: string
  border: string
  onPrimary: string
}

export type PaletteDefaults = {
  primary: string
  accent: string
  outline: string
  bgLight: string
  bgDark: string
  cardLight: string
  cardDark: string
  textLight: string
  textDark: string
  mutedLight: string
  mutedDark: string
  borderLight: string
  borderDark: string
}

export const CLASSIC_PALETTE_DEFAULTS: PaletteDefaults = {
  primary: '#38BDF8',
  accent: '#818CF8',
  outline: '#38BDF8',
  bgLight: '#F0F9FF',
  bgDark: '#111827',
  cardLight: '#FFFFFF',
  cardDark: '#374151',
  textLight: '#0F172A',
  textDark: '#E5E7EB',
  mutedLight: '#54647A',
  mutedDark: '#858688',
  borderLight: '#BAE6FD',
  borderDark: '#4B5563',
}

export const EDITORIAL_PALETTE_DEFAULTS: PaletteDefaults = {
  primary: '#6e1e35',
  accent: '#551629',
  outline: '#6e1e35',
  bgLight: '#fbf7ee',
  bgDark: '#221b17',
  cardLight: '#ffffff',
  cardDark: '#2a2622',
  textLight: '#2a2622',
  textDark: '#fbf7ee',
  mutedLight: '#6f6759',
  mutedDark: '#c9bfae',
  borderLight: '#e7ddc9',
  borderDark: '#4a4038',
}

function color(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

export function adjustColor(colorValue: string, amount: number): string {
  const hex = colorValue.replace(/^#/, '')
  if (!/^[0-9a-f]{3}$|^[0-9a-f]{6}$/i.test(hex)) return colorValue
  const full = hex.length === 3 ? hex.replace(/./g, (c) => c + c) : hex
  return '#' + full.replace(/../g, (pair) =>
    ('0' + Math.min(255, Math.max(0, parseInt(pair, 16) + amount)).toString(16)).slice(-2),
  )
}

/** True for a light hex fill; unknown colour syntaxes are treated as dark. */
export function isLightColor(colorValue?: string): boolean {
  if (!colorValue) return false
  const hex = colorValue.replace('#', '')
  if (hex.length === 3) {
    const r = parseInt(hex[0] + hex[0], 16)
    const g = parseInt(hex[1] + hex[1], 16)
    const b = parseInt(hex[2] + hex[2], 16)
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6
  }
  if (hex.length === 6) {
    const r = parseInt(hex.substring(0, 2), 16)
    const g = parseInt(hex.substring(2, 4), 16)
    const b = parseInt(hex.substring(4, 6), 16)
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6
  }
  return false
}

export function resolvePortfolioPalette(
  appearance: unknown,
  mode: PortfolioThemeMode,
  defaults: PaletteDefaults = CLASSIC_PALETTE_DEFAULTS,
): PortfolioPalette {
  const a = (appearance ?? {}) as Record<string, unknown>
  const dark = mode === 'dark'
  const primary = color(a.primaryColor, defaults.primary)
  return {
    primary,
    accent: color(a.accentColor, defaults.accent),
    outline: color(a.outlineColor, primary),
    bg: dark ? color(a.bgColorDark, defaults.bgDark) : color(a.bgColorLight, defaults.bgLight),
    card: dark
      ? color(a.cardBackgroundDark, defaults.cardDark)
      : color(a.cardBackground, defaults.cardLight),
    text: dark ? color(a.textColorDark, defaults.textDark) : color(a.textColorLight, defaults.textLight),
    muted: dark ? color(a.mutedTextDark, defaults.mutedDark) : color(a.mutedText, defaults.mutedLight),
    border: dark
      ? color(a.borderColorDark, defaults.borderDark)
      : color(a.borderColor, defaults.borderLight),
    onPrimary: isLightColor(primary) ? '#0F172A' : '#FFFFFF',
  }
}

/** CSS custom properties consumed by Classic and the Classic project page. */
export function classicPaletteVars(appearance: unknown, mode: PortfolioThemeMode): CSSProperties {
  const p = resolvePortfolioPalette(appearance, mode)
  return {
    '--color-primary': p.primary,
    '--color-primary-light': adjustColor(p.primary, 40),
    '--color-on-primary': p.onPrimary,
    '--color-accent': p.accent,
    '--color-gradient': `linear-gradient(135deg, ${p.primary}, ${p.accent})`,
    '--color-bg': p.bg,
    '--color-bg-alt': p.card,
    '--color-text': p.text,
    '--color-text-muted': p.muted,
    '--color-muted': p.muted,
    '--color-card': p.card,
    '--color-card-border': p.border,
    '--color-border': p.border,
    '--border-color': p.border,
    '--color-outline': p.outline,
    '--outline-color': p.outline,
  } as CSSProperties
}

/**
 * Editorial keeps its burgundy/cream defaults only while a colour is absent.
 * Once the owner has a value (including the classic seed values written for
 * every profile), that value is used verbatim.
 */
export function editorialPaletteVars(
  appearance: Record<string, unknown>,
): CSSProperties {
  const modeName = String(appearance.defaultColorMode || appearance.colorMode || '')
  const mode: PortfolioThemeMode = modeName.startsWith('dark') ? 'dark' : 'light'
  const p = resolvePortfolioPalette(appearance, mode, EDITORIAL_PALETTE_DEFAULTS)
  return {
    '--emk-accent': p.primary,
    '--emk-accent-deep': p.accent,
    '--emk-accent-soft': `color-mix(in srgb, ${p.primary} 12%, transparent)`,
    '--emk-on-accent': p.onPrimary,
    '--emk-focus': p.outline,
    '--emk-bg': p.bg,
    '--emk-bg-alt': `color-mix(in srgb, ${p.bg} 82%, ${p.card})`,
    '--emk-card': p.card,
    '--emk-ink': p.text,
    '--emk-ink-soft': `color-mix(in srgb, ${p.text} 86%, ${p.bg})`,
    '--emk-ink-muted': p.muted,
    '--emk-line': p.border,
    '--emk-line-strong': p.border,
    '--emk-footer-bg': p.card,
    '--emk-footer-ink': p.text,
  } as CSSProperties
}
