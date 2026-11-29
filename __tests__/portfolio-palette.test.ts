import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  classicPaletteVars,
  resolvePortfolioPalette,
} from '@/lib/portfolio-palette'
import { resolveEditorialAppearanceVars } from '@/lib/editorial-appearance'

const custom = {
  primaryColor: '#112233',
  accentColor: '#445566',
  outlineColor: '#778899',
  bgColorLight: '#f1f2f3',
  cardBackground: '#faf9f8',
  textColorLight: '#101112',
  mutedText: '#5a5b5c',
  borderColor: '#c1c2c3',
  bgColorDark: '#0a0b0c',
  cardBackgroundDark: '#1a1b1c',
  textColorDark: '#e1e2e3',
  mutedTextDark: '#a1a2a3',
  borderColorDark: '#3a3b3c',
  font: 'Lato',
}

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

describe('portfolio palette resolver', () => {
  it('maps all nine Builder colour controls in light mode', () => {
    const p = resolvePortfolioPalette(custom, 'light')
    expect(p.primary).toBe('#112233')
    expect(p.accent).toBe('#445566')
    expect(p.outline).toBe('#778899')
    expect(p.bg).toBe('#f1f2f3')
    expect(p.card).toBe('#faf9f8')
    expect(p.text).toBe('#101112')
    expect(p.muted).toBe('#5a5b5c')
    expect(p.border).toBe('#c1c2c3')
    expect(p.onPrimary).toBe('#FFFFFF')
  })

  it('maps the dark variants and keeps readable on-primary contrast', () => {
    const p = resolvePortfolioPalette(custom, 'dark')
    expect(p.bg).toBe('#0a0b0c')
    expect(p.card).toBe('#1a1b1c')
    expect(p.text).toBe('#e1e2e3')
    expect(p.muted).toBe('#a1a2a3')
    expect(p.border).toBe('#3a3b3c')
    expect(p.onPrimary).toBe('#FFFFFF')

    const lightPrimary = resolvePortfolioPalette(
      { ...custom, primaryColor: '#fefefe' },
      'light',
    )
    expect(lightPrimary.onPrimary).toBe('#0F172A')
  })

  it('exposes the selected tokens to Classic and the Classic project page', () => {
    const vars = classicPaletteVars(custom, 'light') as Record<string, string>
    expect(vars['--color-primary']).toBe('#112233')
    expect(vars['--color-accent']).toBe('#445566')
    expect(vars['--color-outline']).toBe('#778899')
    expect(vars['--color-bg']).toBe('#f1f2f3')
    expect(vars['--color-card']).toBe('#faf9f8')
    expect(vars['--color-text']).toBe('#101112')
    expect(vars['--color-muted']).toBe('#5a5b5c')
    expect(vars['--color-border']).toBe('#c1c2c3')
  })

  it('applies the same palette to Editorial, including focus and footer tokens', () => {
    const vars = resolveEditorialAppearanceVars(custom) as Record<string, string>
    expect(vars['--emk-accent']).toBe('#112233')
    expect(vars['--emk-accent-deep']).toBe('#445566')
    expect(vars['--emk-focus']).toBe('#778899')
    expect(vars['--emk-bg']).toBe('#f1f2f3')
    expect(vars['--emk-card']).toBe('#faf9f8')
    expect(vars['--emk-ink']).toBe('#101112')
    expect(vars['--emk-ink-muted']).toBe('#5a5b5c')
    expect(vars['--emk-line']).toBe('#c1c2c3')
    expect(vars['--emk-footer-bg']).toBe('#faf9f8')
    expect(vars['--emk-footer-ink']).toBe('#101112')
    expect(vars['--emk-body']).toContain('Lato')
  })

  it('honours explicitly saved classic seed colours instead of template-specific overrides', () => {
    const seeded = {
      colorMode: 'dark',
      primaryColor: '#38BDF8',
      accentColor: '#818CF8',
      outlineColor: '#38BDF8',
      bgColorLight: '#F0F9FF',
      bgColorDark: '#111827',
      cardBackground: '#FFFFFF',
      cardBackgroundDark: '#374151',
      textColorLight: '#0F172A',
      textColorDark: '#E5E7EB',
      mutedText: '#54647A',
      mutedTextDark: '#858688',
      borderColor: '#BAE6FD',
      borderColorDark: '#4B5563',
    }
    const vars = resolveEditorialAppearanceVars(seeded) as Record<string, string>
    expect(vars['--emk-accent']).toBe('#38BDF8')
    expect(vars['--emk-bg']).toBe('#111827')
    expect(vars['--emk-ink']).toBe('#E5E7EB')
    expect(vars['--emk-line']).toBe('#4B5563')
  })
})

describe('palette wiring', () => {
  it('routes both templates and project pages through the shared resolver', () => {
    expect(classic).toContain('classicPaletteVars(appearance')
    expect(editorial).toContain('resolveEditorialAppearanceVars(appearance)')
    expect(projectPage).toContain('classicPaletteVars(appearance')
  })

  it('uses the focus-outline token for keyboard focus in the portfolio', () => {
    expect(classic).toContain('ring-[var(--color-outline)]')
    expect(projectPage).toContain('ring-[var(--color-outline)]')
  })
})
