import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { resolvePortfolioImageSrc } from '@/lib/image-display'

const classic = readFileSync(
  resolve(process.cwd(), 'src/components/portfolio/templates/ClassicTemplate.tsx'),
  'utf8',
)
const editorial = readFileSync(
  resolve(process.cwd(), 'src/components/portfolio/templates/EditorialMarketingTemplate.tsx'),
  'utf8',
)

describe('portfolio avatar source', () => {
  it('returns a real source for an uploaded avatar', () => {
    expect(resolvePortfolioImageSrc('https://example.com/avatar.png', 400))
      .toBe('https://example.com/avatar.png')
    expect(
      resolvePortfolioImageSrc(
        'https://res.cloudinary.com/demo/image/upload/v1/avatar.jpg',
        400,
      ),
    ).toContain('/upload/f_auto,q_auto,c_limit,w_400/')
  })

  it('returns no source for missing or unsafe avatar values', () => {
    expect(resolvePortfolioImageSrc(undefined, 400)).toBe('')
    expect(resolvePortfolioImageSrc('', 400)).toBe('')
    expect(resolvePortfolioImageSrc('   ', 400)).toBe('')
    expect(resolvePortfolioImageSrc('javascript:alert(1)', 400)).toBe('')
  })
})

describe('avatar rendering rules', () => {
  it('renders no image element, frame or placeholder when no avatar exists', () => {
    expect(classic).toContain('resolvePortfolioImageSrc(profile.avatarUrl, 800)')
    expect(classic).toContain('{avatarSrc && !avatarFailed ? (')
    expect(classic).toContain('onError={() => setFailedAvatarSrc(avatarSrc)}')
    expect(classic).not.toContain(') : !avatarSrc ? (')
    expect(classic).not.toContain('{initial}')
    expect(classic).not.toContain('const initial = displayName')
  })

  it('hides a broken image instead of leaving an empty frame', () => {
    const mobileBlock = classic.slice(
      classic.indexOf('{/* MOBILE HERO (< md)'),
      classic.indexOf('{/* DESKTOP HERO (>= md)'),
    )
    expect(mobileBlock).toContain('{avatarSrc && !avatarFailed ? (')
    expect(mobileBlock).not.toContain('!avatarSrc')
  })

  it('does not render the Editorial portrait when no image resolves', () => {
    expect(editorial).toContain('resolvePortfolioImageSrc(profile?.avatarUrl, 640)')
    expect(editorial).toContain('{avatarSrc && !avatarFailed && (')
    expect(editorial).toContain('onError={() => setFailedAvatarSrc(avatarSrc)}')
  })
})
