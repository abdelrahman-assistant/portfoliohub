/* eslint-disable @typescript-eslint/no-explicit-any */
import { isSectionVisible } from '@/lib/section-visibility'

/** Localized resolver passed by each template (`pickLang(value, lang)`). */
export type SectionText = (value: unknown) => string

/** Labels for sections that have no editable heading. */
export const SECTION_LABELS: Record<string, { en: string; ar: string }> = {
  hero: { en: 'Home', ar: 'الرئيسية' },
  about: { en: 'About', ar: 'نبذة' },
  projects: { en: 'Projects', ar: 'الأعمال' },
  skills: { en: 'Skills', ar: 'المهارات' },
  experience: { en: 'Experience', ar: 'الخبرة' },
  education: { en: 'Education', ar: 'التعليم' },
  services: { en: 'Services', ar: 'الخدمات' },
  clients: { en: 'Clients', ar: 'العملاء' },
  gallery: { en: 'Gallery', ar: 'معرض الأعمال' },
  files: { en: 'Downloads', ar: 'الملفات' },
  testimonials: { en: 'Testimonials', ar: 'التقييمات' },
  contact: { en: 'Contact', ar: 'تواصل' },
  footer: { en: 'Contact', ar: 'تواصل' },
  custom: { en: 'More', ar: 'المزيد' },
}

/** The real DOM id each section renders (must match both templates). */
export function sectionAnchorId(section: any): string | null {
  const type = typeof section?.sectionType === 'string' ? section.sectionType : ''
  if (!type) return null
  if (type === 'hero') return 'hero'
  if (type === 'footer') return 'contact'
  if (type === 'contact') return 'contact-info'
  if (type === 'custom') {
    return typeof section?.id === 'string' && section.id ? `custom-${section.id}` : null
  }
  return SECTION_LABELS[type] ? type : null
}

/**
 * A visible section can still render nothing (empty education/clients, media
 * without URLs, custom blocks without content). Footer links must use this
 * same decision so they never point at a missing anchor.
 */
export function isPortfolioSectionRenderable(section: any, t: SectionText): boolean {
  if (!section || !isSectionVisible(section)) return false
  const type = section.sectionType
  if (type === 'hero') return false
  const c = section.content || {}
  switch (type) {
    case 'about':
    case 'projects':
    case 'experience':
    case 'services':
    case 'testimonials':
      return true
    case 'clients': {
      const items = Array.isArray(c.items) ? c.items : []
      return items.some((item: any) => Boolean(item?.logoUrl))
    }
    case 'education': {
      const items = Array.isArray(c.items) ? c.items : []
      return items.some((item: any) => Boolean(t(item?.title)))
    }
    case 'skills': {
      const groups = Array.isArray(c.groups) ? c.groups : []
      if (groups.length > 0) {
        return groups.some(
          (group: any) =>
            Array.isArray(group.skills) &&
            group.skills.some((skill: any) => skill && typeof skill.name === 'string' && skill.name.trim()),
        )
      }
      const fallback = Array.isArray(c.skills) ? c.skills : []
      return fallback.some((skill: any) => typeof skill === 'string' && skill.trim() !== '')
    }
    case 'gallery': {
      const items = Array.isArray(c.items) ? c.items : []
      return items.some((item: any) => Boolean(item?.imageUrl || item?.url))
    }
    case 'files': {
      const items = Array.isArray(c.items) ? c.items : []
      return items.some((f: any) => f && (f.url || f.externalUrl))
    }
    case 'contact': {
      const links = Array.isArray(c.links) ? c.links : []
      return (
        links.length > 0 ||
        Boolean(t(c.title)) ||
        Boolean(t(c.headline)) ||
        Boolean(t(c.description))
      )
    }
    case 'custom': {
      const paragraphs = Array.isArray(c.paragraphs)
        ? c.paragraphs.filter((p: any) => typeof p === 'string' && p.trim() !== '')
        : []
      const cards = (Array.isArray(c.cards) ? c.cards : []).filter((card: any) => {
        if (!card || typeof card !== 'object') return false
        return Boolean(
          t(card.title) ||
            t(card.description) ||
            card.image ||
            card.icon ||
            card.linkUrl,
        )
      })
      return Boolean(t(c.title)) || paragraphs.length > 0 || Boolean(t(c.description)) || cards.length > 0
    }
    case 'footer':
      return true
    default:
      return false
  }
}

export function filterRenderableSections(sections: any[], t: SectionText): any[] {
  return (Array.isArray(sections) ? sections : []).filter((section) => isPortfolioSectionRenderable(section, t))
}

/** Resolve one Quick Link label; custom sections prefer their own title. */
export function sectionLabel(section: any, lang: 'ar' | 'en', t: SectionText): string {
  const type = typeof section?.sectionType === 'string' ? section.sectionType : ''
  const custom = t(section?.content?.title)
  if (type === 'custom') return custom || SECTION_LABELS.custom[lang]
  return custom || SECTION_LABELS[type]?.[lang] || type
}

/**
 * Build the footer Quick Links list from sections that really render.
 * `linkPrefix` turns anchors into cross-page links on project detail pages.
 * `includeContactFallback` is true only when the caller also renders an element
 * with `id="contact"` for hidden/absent footer sections.
 */
export function buildPortfolioQuickLinks({
  sections,
  lang,
  t,
  linkPrefix = '',
  includeContactFallback = false,
}: {
  sections: any[]
  lang: 'ar' | 'en'
  t: SectionText
  linkPrefix?: string
  includeContactFallback?: boolean
}): { label: string; href: string }[] {
  const links: { label: string; href: string }[] = []
  const seen = new Set<string>()

  for (const section of Array.isArray(sections) ? sections : []) {
    if (!section || section.sectionType === 'footer') continue
    const isHero = section.sectionType === 'hero'
    if (isHero) {
      if (!isSectionVisible(section)) continue
    } else if (!isPortfolioSectionRenderable(section, t)) {
      continue
    }
    const anchor = sectionAnchorId(section)
    if (!anchor) continue
    const href = `${linkPrefix}#${anchor}`
    if (seen.has(href)) continue
    seen.add(href)
    links.push({ label: sectionLabel(section, lang, t), href })
  }

  if (includeContactFallback) {
    const hasContactTarget = links.some(
      (link) => link.href === `${linkPrefix}#contact` || link.href === `${linkPrefix}#contact-info`,
    )
    if (!hasContactTarget) {
      links.push({ label: SECTION_LABELS.contact[lang], href: `${linkPrefix}#contact` })
    }
  }

  return links
}
