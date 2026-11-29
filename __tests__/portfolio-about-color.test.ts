import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const classic = readFileSync(
  resolve(process.cwd(), 'src/components/portfolio/templates/ClassicTemplate.tsx'),
  'utf8',
)
const editorial = readFileSync(
  resolve(process.cwd(), 'src/components/portfolio/templates/EditorialMarketingTemplate.tsx'),
  'utf8',
)

describe('About Me text colour consistency', () => {
  it('uses the selected text token in both the mobile and desktop layouts', () => {
    const aboutBlock = classic.slice(
      classic.indexOf("case 'about':"),
      classic.indexOf("case 'skills':"),
    )
    expect(aboutBlock).toContain('text-[var(--color-text)] leading-[1.9]')
    expect(aboutBlock).toContain('col-span-3 text-[var(--color-text)] leading-[1.75]')
    expect(aboutBlock).toContain('text-[var(--color-text)] leading-[1.75]')
    expect(aboutBlock).not.toContain('text-[var(--color-text)]/80')
    expect(aboutBlock).not.toContain('col-span-3 text-[var(--color-text-muted)]')
  })

  it('does not add a mobile-only colour override for About body copy', () => {
    const mobileBlock = classic.slice(
      classic.indexOf('{/* MOBILE VIEW (< md)'),
      classic.indexOf('{/* DESKTOP VIEW (>= md)'),
    )
    expect(mobileBlock).toContain('text-[var(--color-text)]')
    expect(mobileBlock).not.toContain('text-[var(--color-text-muted)]')
  })

  it('keeps Editorial About copy on the selected ink token', () => {
    expect(editorial).toContain("className={styles['emk__about-text']}")
  })
})
