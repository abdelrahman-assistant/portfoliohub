import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pickLang } from '@/lib/portfolio-language'
import {
  buildPortfolioQuickLinks,
  isPortfolioSectionRenderable,
  sectionAnchorId,
  sectionLabel,
} from '@/lib/portfolio-navigation'

const t = (value: unknown) => pickLang(value as never, 'en')

const sections = [
  {
    id: 'hero-id',
    sectionType: 'hero',
    sectionOrder: 1,
    content: {},
    settings: { isVisible: true },
  },
  {
    id: 'about-id',
    sectionType: 'about',
    sectionOrder: 2,
    content: { title: { en: 'About me', ar: 'نبذة' } },
    settings: { isVisible: true },
  },
  {
    id: 'hidden-id',
    sectionType: 'projects',
    sectionOrder: 3,
    content: {},
    settings: { isVisible: false },
  },
  {
    id: 'education-id',
    sectionType: 'education',
    sectionOrder: 4,
    content: { items: [{ title: { en: '', ar: '' } }] },
    settings: { isVisible: true },
  },
  {
    id: 'gallery-id',
    sectionType: 'gallery',
    sectionOrder: 5,
    content: { items: [{ imageUrl: '' }] },
    settings: { isVisible: true },
  },
  {
    id: 'abc',
    sectionType: 'custom',
    sectionOrder: 6,
    content: { title: { en: 'Speaking', ar: 'التحدث' } },
    settings: { isVisible: true },
  },
  {
    id: 'footer-id',
    sectionType: 'footer',
    sectionOrder: 7,
    content: {},
    settings: { isVisible: true },
  },
]

describe('portfolio Quick Links', () => {
  it('maps each section type to the anchor that actually renders', () => {
    expect(sectionAnchorId({ sectionType: 'hero' })).toBe('hero')
    expect(sectionAnchorId({ sectionType: 'contact' })).toBe('contact-info')
    expect(sectionAnchorId({ sectionType: 'footer' })).toBe('contact')
    expect(sectionAnchorId({ sectionType: 'custom', id: 'abc' })).toBe('custom-abc')
    expect(sectionAnchorId({ sectionType: 'custom' })).toBeNull()
    expect(sectionAnchorId({ sectionType: 'unknown' })).toBeNull()
  })

  it('omits hidden and empty sections and keeps real destinations', () => {
    const links = buildPortfolioQuickLinks({
      sections,
      lang: 'en',
      t,
      includeContactFallback: true,
    })
    const hrefs = links.map((link) => link.href)
    expect(hrefs).toEqual([
      '#hero',
      '#about',
      '#custom-abc',
      '#contact',
    ])
    expect(hrefs).not.toContain('#projects')
    expect(hrefs).not.toContain('#education')
    expect(hrefs).not.toContain('#gallery')
  })

  it('uses the Contact section instead of a duplicate footer fallback', () => {
    const withContact = [
      ...sections,
      {
        id: 'contact-id',
        sectionType: 'contact',
        sectionOrder: 6,
        content: { links: [{ type: 'email', value: 'a@example.com' }] },
        settings: { isVisible: true },
      },
    ]
    const links = buildPortfolioQuickLinks({
      sections: withContact,
      lang: 'en',
      t,
      includeContactFallback: true,
    })
    const contacts = links.filter((link) => link.label === 'Contact')
    expect(contacts).toHaveLength(1)
    expect(contacts[0].href).toBe('#contact-info')
  })

  it('prefixes project-detail links back to the portfolio home', () => {
    const links = buildPortfolioQuickLinks({
      sections,
      lang: 'ar',
      t: (value) => pickLang(value as never, 'ar'),
      linkPrefix: '/u/sara',
      includeContactFallback: true,
    })
    expect(links.every((link) => link.href.startsWith('/u/sara#'))).toBe(true)
    expect(links.map((link) => link.href)).toContain('/u/sara#hero')
  })

  it('never leaves a footer linking at an empty renderable section', () => {
    expect(isPortfolioSectionRenderable({
      sectionType: 'clients',
      settings: { isVisible: true },
      content: { items: [{ logoUrl: '' }] },
    }, t)).toBe(false)
    expect(isPortfolioSectionRenderable({
      sectionType: 'skills',
      settings: { isVisible: true },
      content: { skills: [] },
    }, t)).toBe(false)
    expect(isPortfolioSectionRenderable({
      sectionType: 'gallery',
      settings: { isVisible: true },
      content: { items: [{ imageUrl: '' }] },
    }, t)).toBe(false)
    expect(isPortfolioSectionRenderable({
      sectionType: 'files',
      settings: { isVisible: true },
      content: { items: [{ label: { en: 'CV' } }] },
    }, t)).toBe(false)
    expect(isPortfolioSectionRenderable({
      sectionType: 'about',
      settings: { isVisible: true },
      content: { biography: { en: 'Bio' } },
    }, t)).toBe(true)
  })

  it('labels standard sections bilingually and custom sections by title', () => {
    expect(sectionLabel({ sectionType: 'gallery' }, 'ar', t)).toBe('معرض الأعمال')
    expect(sectionLabel({ sectionType: 'custom', content: { title: { en: 'Speaking' } } }, 'en', t))
      .toBe('Speaking')
  })
})

describe('Quick Links footer wiring', () => {
  const footer = readFileSync(
    resolve(process.cwd(), 'src/components/portfolio/PortfolioFooter.tsx'),
    'utf8',
  )
  const classic = readFileSync(
    resolve(process.cwd(), 'src/components/portfolio/templates/ClassicTemplate.tsx'),
    'utf8',
  )
  const projectPage = readFileSync(
    resolve(process.cwd(), 'src/app/u/[username]/projects/[slug]/ProjectPageView.tsx'),
    'utf8',
  )

  it('uses the shared renderability-aware builder instead of raw section ids', () => {
    expect(footer).toContain('buildPortfolioQuickLinks')
    expect(footer).not.toContain('anchorFor')
    expect(classic).toContain('isPortfolioSectionRenderable(section, t)')
    expect(projectPage).toContain('linkPrefix={`/u/${profile.username}`}')
  })

  it('keeps a contact anchor when the footer is hidden but the strip is shown', () => {
    expect(classic).toContain('id="contact"')
    expect(classic).toContain('<PortfolioFooter')
  })
})
