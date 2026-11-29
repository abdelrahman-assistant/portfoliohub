import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  getPortfolioDisplayLang,
  getPortfolioLang,
  pickLang,
  portfolioDirection,
  withPortfolioLang,
} from '@/lib/portfolio-language'

const classic = readFileSync(
  resolve(process.cwd(), 'src/components/portfolio/templates/ClassicTemplate.tsx'),
  'utf8',
)
const editorial = readFileSync(
  resolve(process.cwd(), 'src/components/portfolio/templates/EditorialMarketingTemplate.tsx'),
  'utf8',
)
const projectPage = readFileSync(
  resolve(process.cwd(), 'src/app/u/[username]/projects/[slug]/ProjectPageView.tsx'),
  'utf8',
)
const livePreview = readFileSync(
  resolve(process.cwd(), 'src/app/profile/builder/LivePreview.tsx'),
  'utf8',
)
const themeSettings = readFileSync(
  resolve(process.cwd(), 'src/app/profile/builder/ThemeSettings.tsx'),
  'utf8',
)

describe('portfolio language resolution', () => {
  it('reads the canonical key first and tolerates the legacy key', () => {
    expect(getPortfolioLang({ n: 'ar', defaultLanguage: 'en' })).toBe('ar')
    expect(getPortfolioLang({ defaultLanguage: 'ar' })).toBe('ar')
    expect(getPortfolioLang({ n: 'both' })).toBe('both')
    expect(getPortfolioLang({ n: 'invalid' })).toBe('en')
    expect(getPortfolioLang(undefined)).toBe('en')
  })

  it('maps the display language and direction deterministically', () => {
    expect(getPortfolioDisplayLang({ n: 'ar' })).toBe('ar')
    expect(getPortfolioDisplayLang({ n: 'en' })).toBe('en')
    // Bilingual keeps both fields editable but has always displayed English.
    expect(getPortfolioDisplayLang({ n: 'both' })).toBe('en')
    expect(portfolioDirection('ar')).toBe('rtl')
    expect(portfolioDirection('en')).toBe('ltr')
  })

  it('falls back to the other language without translating content', () => {
    expect(pickLang({ ar: 'مرحبا', en: '' }, 'en')).toBe('مرحبا')
    expect(pickLang({ ar: '', en: 'Hello' }, 'ar')).toBe('Hello')
    expect(pickLang({ ar: '', en: '' }, 'ar')).toBe('')
    expect(pickLang('Legacy flat value', 'ar')).toBe('Legacy flat value')
  })

  it('persists the choice in the existing appearance keys without dropping other settings', () => {
    const next = withPortfolioLang({ primaryColor: '#123456', n: 'en' }, 'ar')
    expect(next.n).toBe('ar')
    expect(next.defaultLanguage).toBe('ar')
    expect(next.primaryColor).toBe('#123456')
  })
})

describe('language wiring in builder and public views', () => {
  it('exposes the owner-facing language control', () => {
    expect(themeSettings).toContain('theme.languageDirection')
    expect(themeSettings).toContain('handlePortfolioLangChange')
    expect(themeSettings).toContain("t('theme.languageFallbackHint')")
  })

  it('applies lang + direction in the preview, both templates and project details', () => {
    expect(livePreview).toContain('getPortfolioLang')
    expect(livePreview).toContain("dir={isAr ? 'rtl' : 'ltr'}")
    expect(editorial).toContain('dir={dir}')
    expect(editorial).toContain('lang={lang}')
    expect(classic).toContain("dir={lang === 'ar' ? 'rtl' : 'ltr'}")
    expect(classic).toContain('lang={lang}')
    expect(projectPage).toContain("dir={lang === 'ar' ? 'rtl' : 'ltr'}")
    expect(projectPage).toContain('lang={lang}')
  })
})
