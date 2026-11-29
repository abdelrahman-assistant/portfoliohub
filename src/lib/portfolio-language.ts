// Portfolio language resolution (Round 3, item 8).
//
// History: older builder saves wrote the portfolio language under
// `appearance.defaultLanguage`; newer code writes/reads `appearance.n`.
// Both keys can exist in stored JSON (appearance is a loose catch-all), so
// every reader must agree on one resolution order to avoid the two keys
// drifting apart (e.g. a language switch that only updates one of them).
//
// Canonical key: `n`. Legacy fallback: `defaultLanguage`. No migration is
// performed — absent/unknown values resolve to `'en'` (the previous default).

export type PortfolioLang = 'ar' | 'en' | 'both'
export type PortfolioDisplayLang = 'ar' | 'en'

/** Reads the portfolio language from an `appearance` object, tolerating both keys. */
export function getPortfolioLang(appearance: unknown): PortfolioLang {
  const a = (appearance ?? {}) as Record<string, unknown>
  const value = a['n'] ?? a['defaultLanguage']
  return value === 'ar' || value === 'en' || value === 'both' ? value : 'en'
}

/**
 * The language actually shown to visitors. `both` keeps both content fields
 * editable in the Builder but has always rendered English; the UI labels that
 * explicitly instead of silently guessing per field.
 */
export function getPortfolioDisplayLang(appearance: unknown): PortfolioDisplayLang {
  return getPortfolioLang(appearance) === 'ar' ? 'ar' : 'en'
}

export function portfolioDirection(lang: PortfolioDisplayLang): 'rtl' | 'ltr' {
  return lang === 'ar' ? 'rtl' : 'ltr'
}

/**
 * Persist the owner's choice in the existing canonical `n` key and mirror the
 * legacy `defaultLanguage` key so older readers cannot drift. No migration.
 */
export function withPortfolioLang(
  appearance: Record<string, unknown> | null | undefined,
  lang: PortfolioLang,
): Record<string, unknown> {
  return {
    ...(appearance || {}),
    n: lang,
    defaultLanguage: lang,
  }
}

/** A user-content value that may be `{ar,en}`, a single string, or empty. */
export type LocalizedValue =
  | { ar?: string | null; en?: string | null }
  | string
  | null
  | undefined

/**
 * Resolves a `{ar,en}` (or flat string) user-content value for the visitor's
 * language, falling back to the OTHER language when the requested one is empty
 * (Round 3, item 8). Empty when both are empty — callers then render their
 * built-in placeholder/default.
 */
export function pickLang(value: LocalizedValue, lang: 'ar' | 'en'): string {
  if (value == null) return ''
  if (typeof value === 'string') return value
  const other: 'ar' | 'en' = lang === 'ar' ? 'en' : 'ar'
  return (value[lang] || value[other] || '').toString()
}

