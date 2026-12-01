/* eslint-disable @typescript-eslint/no-explicit-any */
// Two HTML-based portfolio templates ("rayhan" dark, "axel" light).
//
// The templates are visual skins only. Every piece of content comes from the
// builder profile: the hero fields, and every visible section in the user's
// own order (about, skills, experience, education, services, projects,
// clients, gallery, files, testimonials, contact, footer, custom). Nothing
// is hardcoded except the interface labels, which follow the portfolio
// language (Arabic / English).
//
// Each design is a standalone HTML document converted into a token template
// ({{TOKEN}} slots and {{#IF_X}} blocks). Rendering happens inside an iframe
// (see HtmlTemplateFrame) so the template CSS never leaks into the app.
//
// When `editable` is true (builder preview only) editable text carries a
// `data-f` attribute naming the profile field behind it, so the builder can
// edit it in place.
import { getPortfolioLang } from '@/lib/portfolio-language'
import { isSectionVisible } from '@/lib/section-visibility'
import { isPortfolioSectionRenderable } from '@/lib/portfolio-navigation'
import { resolveProjectCardDestination } from '@/lib/project-card-links'
import { stripLockedSectionsForFree } from '@/lib/free-sections'
import { readProjectItemCards, isProjectFileIconText } from '@/lib/project-card-visuals'
import { RAYHAN_HTML } from './html-templates/rayhan-html'
import { AXEL_HTML } from './html-templates/axel-html'

export const HTML_TEMPLATE_IDS = ['rayhan', 'axel'] as const
export type HtmlTemplateId = (typeof HTML_TEMPLATE_IDS)[number]

export function isHtmlTemplateId(value: unknown): value is HtmlTemplateId {
  return typeof value === 'string' && (HTML_TEMPLATE_IDS as readonly string[]).includes(value)
}

type Lang = 'ar' | 'en'

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c])
}

function safeUrl(value: unknown): string {
  const raw = String(value ?? '').trim()
  if (!raw) return ''
  if (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(raw)) return raw.replace(/"/g, '%22')
  return ''
}

/** Localized text: plain string, {en, ar}, or undefined. */
function txt(value: unknown, lang: Lang): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  if (Array.isArray(value)) return value.map((v) => txt(v, lang)).filter(Boolean).join(' ')
  if (typeof value === 'object') {
    const o = value as Record<string, unknown>
    const picked = o[lang] ?? o.en ?? o.ar ?? o.default ?? ''
    return typeof picked === 'string' ? picked : txt(picked, lang)
  }
  return ''
}

function firstText(lang: Lang, ...values: unknown[]): string {
  for (const v of values) {
    const t = txt(v, lang).trim()
    if (t) return t
  }
  return ''
}

function twoLines(value: string): [string, string] {
  const words = value.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return ['', '']
  if (words.length === 1) return [words[0], '']
  return [words[0], words.slice(1).join(' ')]
}

function initials(value: string): string {
  const words = value.trim().split(/\s+/).filter(Boolean)
  return words.slice(0, 2).map((w) => Array.from(w)[0]?.toUpperCase() ?? '').join('.')
}

// ---------------------------------------------------------------- labels
const L: Record<Lang, Record<string, string>> = {
  en: {
    hello: "Hello, I'm",
    portfolio: 'Portfolio',
    viewWork: 'View my work',
    letsTalk: "Let's talk",
    getInTouch: 'Get in touch',
    present: 'Present',
    project: 'Project',
    viewProject: 'View project',
    navigation: 'Navigation',
    contact: 'Contact',
    rights: 'All rights reserved.',
    about: 'About',
    skills: 'Skills',
    experience: 'Experience',
    education: 'Education',
    services: 'Services',
    projects: 'Projects',
    clients: 'Clients',
    gallery: 'Gallery',
    files: 'Files',
    testimonials: 'Testimonials',
    custom: 'More',
    open: 'Open',
    home: 'Home',
  },
  ar: {
    hello: 'مرحبًا، أنا',
    portfolio: 'بورتفوليو',
    viewWork: 'شاهد أعمالي',
    letsTalk: 'تواصل معي',
    getInTouch: 'تواصل معي',
    present: 'حتى الآن',
    project: 'مشروع',
    viewProject: 'عرض المشروع',
    navigation: 'التنقل',
    contact: 'تواصل',
    rights: 'جميع الحقوق محفوظة.',
    about: 'نبذة عني',
    skills: 'المهارات',
    experience: 'الخبرات',
    education: 'التعليم',
    services: 'الخدمات',
    projects: 'المشاريع',
    clients: 'العملاء',
    gallery: 'المعرض',
    files: 'الملفات',
    testimonials: 'آراء العملاء',
    custom: 'المزيد',
    open: 'فتح',
    home: 'الرئيسية',
  },
}

// ---------------------------------------------------------------- sections
type Section = Record<string, any> & { __key: string }

function flatSections(profile: any): Section[] {
  const pages = Array.isArray(profile?.pages) ? profile.pages : []
  const out: Section[] = []
  let i = 0
  for (const page of pages) {
    if (!Array.isArray(page?.sections)) continue
    for (const s of page.sections) {
      if (s && typeof s === 'object') {
        out.push({ ...s, __key: typeof s.id === 'string' && s.id ? s.id : `@${i}` })
      }
      i += 1
    }
  }
  return out
}

function byOrder(sections: Section[]): Section[] {
  return sections
    .map((s, i) => ({ s, i }))
    .sort((a, b) => (Number(a.s.sectionOrder ?? a.i) - Number(b.s.sectionOrder ?? b.i)) || a.i - b.i)
    .map((x) => x.s)
}

type ContactEntry = { label: string; href: string; icon: string; type: string }

const ICON_BY_TYPE: Record<string, string> = {
  email: '✉', phone: '☏', whatsapp: '☏', website: '◎', linkedin: 'in', github: '⌘',
  behance: 'Bē', instagram: '◎', facebook: 'f', x: '𝕏',
}

function contactEntries(links: any[], lang: Lang): ContactEntry[] {
  const out: ContactEntry[] = []
  const seen = new Set<string>()
  for (const link of Array.isArray(links) ? links : []) {
    if (!link || typeof link !== 'object') continue
    const type = String(link.type ?? link.platform ?? '').toLowerCase()
    const value = String(link.value ?? '').trim()
    const url = safeUrl(link.url)
    const label = firstText(lang, link.label, value)
    if (!value && !url) continue
    const dedupe = `${type}|${value || url}`
    if (seen.has(dedupe)) continue
    seen.add(dedupe)
    const icon = ICON_BY_TYPE[type] ?? '◎'
    if (type === 'email') {
      out.push({ label: label || value, href: `mailto:${value || url.replace(/^mailto:/, '')}`, icon, type })
    } else if (type === 'phone' || type === 'whatsapp') {
      const digits = value.replace(/[^0-9+]/g, '')
      const href = type === 'whatsapp' && digits ? `https://wa.me/${digits.replace(/^\+/, '')}` : `tel:${digits}`
      out.push({ label: label || value, href, icon, type })
    } else if (url || /^https?:\/\//i.test(value)) {
      const href = url || safeUrl(value)
      if (href) out.push({ label: label || value || href, href, icon, type })
    }
  }
  return out
}

const dateText = (v: unknown) => String(v ?? '').trim()

// ---------------------------------------------------------------- html bits
function renderSections(
  id: HtmlTemplateId,
  profile: any,
  ordered: Section[],
  lang: Lang,
  editable: boolean,
  isFree = false,
): { html: string; navItems: { href: string; label: string }[]; hasContact: boolean; contactAnchor: string; firstProjectsAnchor: string } {
  const l = L[lang]
  const F = (path: string) => (editable ? ` data-f="${esc(path)}"` : '')
  const IM = (path: string) => (editable ? ` data-img="${esc(path)}"` : '')
  const LK = (path: string) => (editable ? ` data-link="${esc(path)}"` : '')
  const username = typeof profile?.username === 'string' ? profile.username : ''
  const parts: string[] = []
  const navItems: { href: string; label: string }[] = []
  let hasContact = false
  let contactAnchor = ''
  let firstProjectsAnchor = ''
  const tt = (v: unknown) => txt(v, lang)

  for (const s of ordered) {
    const type = String(s.sectionType ?? '').toLowerCase()
    if (type === 'hero' || type === 'footer') continue
    if (!isSectionVisible(s)) continue
    if (!isPortfolioSectionRenderable(s, tt)) continue
    const c = s.content || {}
    const anchor = `sec-${String(s.__key).replace(/[^A-Za-z0-9_-]/g, '')}`
    const title = firstText(lang, c.title, c.heading, c.headline) || l[type] || l.custom
    const titleField = c.title !== undefined || c.heading === undefined ? 'title' : 'heading'
    const head = (desc?: string) =>
      `<div class="ps-head"><h2${F(`sec.${s.__key}.${titleField}`)}>${esc(title)}</h2>${
        desc ? `<p${F(`sec.${s.__key}.description`)}>${esc(desc)}</p>` : ''
      }</div>`
    const desc = firstText(lang, c.description, c.subtitle, c.subheading)
    let body = ''

    switch (type) {
      case 'about': {
        const text = firstText(lang, c.text, c.biography, c.description, profile?.bio)
        const textField = c.text !== undefined ? 'text' : c.biography !== undefined ? 'biography' : 'description'
        const img = safeUrl(c.image)
        const stats = (Array.isArray(c.stats) ? c.stats : [])
          .map((st: any, i: number) => ({ v: firstText(lang, st?.value), n: firstText(lang, st?.label), i }))
          .filter((st: any) => st.v)
        const statsHtml =
          stats.length > 0 && id !== 'rayhan'
            ? `<div class="ps-stats">${stats
                .map(
                  (st: any) =>
                    `<div class="ps-stat"><strong${F(`sec.${s.__key}.stats.${st.i}.value`)}>${esc(st.v)}</strong><span${F(`sec.${s.__key}.stats.${st.i}.label`)}>${esc(st.n)}</span></div>`,
                )
                .join('')}</div>`
            : ''
        body = `${head()}<div class="ps-about${img ? ' has-img' : ''}"><div><div class="ps-text"${F(`sec.${s.__key}.${textField}`)}>${esc(text)}</div>${statsHtml}</div>${img ? `<img${IM(`sec.${s.__key}.image`)} src="${esc(img)}" alt="${esc(title)}" loading="lazy">` : ''}</div>`
        break
      }
      case 'skills': {
        const mode = c.displayMode || 'chips'
        const groups: { name: string; skills: { name: string; pct?: number; path: string }[] }[] = []
        if (Array.isArray(c.groups) && c.groups.length) {
          c.groups.forEach((g: any, gi: number) => {
            const list = (Array.isArray(g?.skills) ? g.skills : [])
              .map((sk: any, si: number) => ({
                name: typeof sk === 'string' ? sk : firstText(lang, sk?.name, sk?.title),
                pct: typeof sk?.percentage === 'number' ? sk.percentage : undefined,
                path: `sec.${s.__key}.groups.${gi}.skills.${si}.name`,
              }))
              .filter((sk: any) => sk.name)
            if (list.length) groups.push({ name: firstText(lang, g?.name, g?.title), skills: list })
          })
        } else if (Array.isArray(c.skills)) {
          const list = c.skills
            .map((sk: any, si: number) => ({
              name: typeof sk === 'string' ? sk : firstText(lang, sk?.name, sk?.title),
              pct: undefined as number | undefined,
              path: `sec.${s.__key}.skills.${si}`,
            }))
            .filter((sk: any) => sk.name)
          if (list.length) groups.push({ name: '', skills: list })
        }
        const render = (g: (typeof groups)[number]) => {
          const bars = g.skills.filter((sk) => typeof sk.pct === 'number')
          const showBars = mode !== 'chips' && bars.length > 0
          const showChips = mode !== 'bars' || bars.length === 0
          return `<div class="ps-group">${g.name ? `<h3>${esc(g.name)}</h3>` : ''}${
            showChips
              ? `<div class="ps-chips">${g.skills.map((sk) => `<span${F(sk.path)}>${esc(sk.name)}</span>`).join('')}</div>`
              : ''
          }${
            showBars
              ? `<div class="ps-bars">${bars
                  .map(
                    (sk) =>
                      `<div class="skill"><div class="skill-top"><span${F(sk.path)}>${esc(sk.name)}</span><span>${sk.pct}%</span></div><div class="bar"><i style="width:${sk.pct}%"></i></div></div>`,
                  )
                  .join('')}</div>`
              : ''
          }</div>`
        }
        body = `${head(desc)}${groups.map(render).join('')}`
        break
      }
      case 'experience': {
        const items = Array.isArray(c.items) ? c.items : []
        const rows = items
          .map((it: any, i: number) => {
            const role = firstText(lang, it?.jobTitle, it?.title)
            const company = firstText(lang, it?.companyName, it?.company)
            if (!role && !company) return ''
            const start = dateText(it?.startDate)
            const current = Boolean(it?.current || it?.isCurrent)
            const end = current ? l.present : dateText(it?.endDate)
            const when = [start, end].filter(Boolean).join(' – ')
            const place = [company, firstText(lang, it?.location)].filter(Boolean).join(' · ')
            const d = firstText(lang, it?.description)
            return `<div class="ps-tl"><time>${esc(when)}</time><div><h3${F(`sec.${s.__key}.items.${i}.jobTitle`)}>${esc(role || company)}</h3>${
              place ? `<small>${esc(place)}</small>` : ''
            }${d ? `<p${F(`sec.${s.__key}.items.${i}.description`)}>${esc(d)}</p>` : ''}</div></div>`
          })
          .join('')
        body = `${head(desc)}<div class="ps-timeline">${rows}</div>`
        break
      }
      case 'education': {
        const items = Array.isArray(c.items) ? c.items : []
        const rows = items
          .map((it: any, i: number) => {
            const name = firstText(lang, it?.title)
            if (!name) return ''
            const place = firstText(lang, it?.institution, it?.subtitle)
            const d = firstText(lang, it?.description)
            return `<div class="ps-tl"><time>${esc(firstText(lang, it?.date))}</time><div><h3${F(`sec.${s.__key}.items.${i}.title`)}>${esc(name)}</h3>${
              place ? `<small>${esc(place)}</small>` : ''
            }${d ? `<p${F(`sec.${s.__key}.items.${i}.description`)}>${esc(d)}</p>` : ''}</div></div>`
          })
          .join('')
        body = `${head(desc)}<div class="ps-timeline">${rows}</div>`
        break
      }
      case 'services': {
        const raw = Array.isArray(c.services) && c.services.length ? c.services : Array.isArray(c.items) ? c.items : []
        const key = Array.isArray(c.services) && c.services.length ? 'services' : 'items'
        const cards = raw
          .map((it: any, i: number) => {
            const name = firstText(lang, it?.title, it?.name)
            if (!name) return ''
            const d = firstText(lang, it?.description)
            const feats = (Array.isArray(it?.features) ? it.features : []).filter((f: any) => typeof f === 'string' && f)
            return `<article class="ps-card"><h3${F(`sec.${s.__key}.${key}.${i}.title`)}>${esc(name)}</h3>${
              d ? `<p${F(`sec.${s.__key}.${key}.${i}.description`)}>${esc(d)}</p>` : ''
            }${feats.length ? `<ul>${feats.map((f: string) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}</article>`
          })
          .join('')
        body = `${head(desc)}<div class="ps-grid">${cards}</div>`
        break
      }
      case 'projects': {
        if (!firstProjectsAnchor) firstProjectsAnchor = `#${anchor}`
        const pages = (Array.isArray(profile?.projectPages) ? profile.projectPages : []).filter(
          (p: any) => p && p.showInProjects !== false,
        )
        const cards = pages
          .map((p: any) => {
            const name = firstText(lang, p.title)
            if (!name) return ''
            const sub = firstText(lang, p.description)
            const tags = (Array.isArray(p.tags) ? p.tags : []).filter((t: any) => typeof t === 'string' && t).slice(0, 4)
            const img = safeUrl(p.coverImage)
            // Follow the card's own link (linked project page or external URL).
            // A card with no link renders as a plain card, never a guessed
            // /projects/<card-slug> URL (that page is not public: 404).
            const dest = resolveProjectCardDestination(p, {
              username,
              isFree,
              pages: Array.isArray(profile?.projectPages) ? profile.projectPages : null,
            })
            const href = dest ? dest.href : ''
            const external = dest?.kind === 'external'
            const inner = `${img ? `<div class="ps-cover"><img${IM(`proj.${p.id}.coverImage`)} src="${esc(img)}" alt="${esc(name)}" loading="lazy"></div>` : ''}<div class="ps-pbody"><h3${F(`proj.${p.id}.title`)}>${esc(name)}</h3>${
              sub ? `<p${F(`proj.${p.id}.description`)}>${esc(sub)}</p>` : ''
            }${tags.length ? `<div class="ps-tags">${tags.map((t: string) => `<span>${esc(t)}</span>`).join('')}</div>` : ''}</div>`
            return href && !editable
              ? `<a class="ps-card ps-proj" href="${esc(href)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${inner}</a>`
              : `<article class="ps-card ps-proj">${inner}</article>`
          })
          .join('')
        body = `${head(desc)}<div class="ps-grid ps-grid-proj">${cards}</div>`
        break
      }
      case 'clients': {
        const items = (Array.isArray(c.items) ? c.items : [])
          .map((it: any, oi: number) => ({ it, oi }))
          .filter((x: any) => x.it?.logoUrl)
        const logos = items
          .map(({ it, oi }: any) => {
            const img = `<img${IM(`sec.${s.__key}.items.${oi}.logoUrl`)} src="${esc(safeUrl(it.logoUrl))}" alt="${esc(firstText(lang, it?.name))}" loading="lazy">`
            const href = safeUrl(it.url)
            return href ? `<a${LK(`sec.${s.__key}.items.${oi}.url`)} href="${esc(href)}" target="_blank" rel="noopener noreferrer">${img}</a>` : img
          })
          .join('')
        body = `${head(desc)}<div class="ps-logos">${logos}</div>`
        break
      }
      case 'gallery': {
        const items = (Array.isArray(c.items) ? c.items : [])
          .map((it: any, oi: number) => ({ it, oi }))
          .filter((x: any) => x.it?.imageUrl || x.it?.url)
        const imgs = items
          .map(({ it, oi: i }: any) => {
            const src = safeUrl(it.imageUrl || it.url)
            const cap = firstText(lang, it?.caption)
            return `<figure><img${IM(`sec.${s.__key}.items.${i}.${it.imageUrl ? 'imageUrl' : 'url'}`)} src="${esc(src)}" alt="${esc(cap)}" loading="lazy">${
              cap ? `<figcaption${F(`sec.${s.__key}.items.${i}.caption`)}>${esc(cap)}</figcaption>` : ''
            }</figure>`
          })
          .join('')
        body = `${head(desc)}<div class="ps-gallery">${imgs}</div>`
        break
      }
      case 'files': {
        const items = (Array.isArray(c.items) ? c.items : [])
          .map((it: any, oi: number) => ({ it, oi }))
          .filter((x: any) => x.it && (x.it.url || x.it.externalUrl))
        const rows = items
          .map(({ it, oi: i }: any) => {
            const href = safeUrl(it.externalUrl || it.url)
            const label = firstText(lang, it?.label) || href
            return href
              ? `<a class="ps-file"${LK(`sec.${s.__key}.items.${i}.${it.externalUrl ? 'externalUrl' : 'url'}`)} href="${esc(href)}" target="_blank" rel="noopener noreferrer"><i>⇩</i><span${F(`sec.${s.__key}.items.${i}.label`)}>${esc(label)}</span></a>`
              : ''
          })
          .join('')
        body = `${head(desc)}<div class="ps-files">${rows}</div>`
        break
      }
      case 'testimonials': {
        const items = Array.isArray(c.items) ? c.items : []
        const cards = items
          .map((it: any, i: number) => {
            const quote = firstText(lang, it?.text, it?.body, it?.quote)
            if (!quote) return ''
            const name = firstText(lang, it?.name, it?.author)
            const role = firstText(lang, it?.title, it?.role)
            const photo = safeUrl(it?.photoUrl)
            const stars = typeof it?.rating === 'number' && it.rating > 0 ? '★'.repeat(Math.round(it.rating)) : ''
            return `<article class="ps-card ps-quote">${stars ? `<div class="ps-stars">${stars}</div>` : ''}<p${F(`sec.${s.__key}.items.${i}.text`)}>${esc(quote)}</p><div class="ps-who">${
              photo ? `<img${IM(`sec.${s.__key}.items.${i}.photoUrl`)} src="${esc(photo)}" alt="" loading="lazy">` : ''
            }<div><b${F(`sec.${s.__key}.items.${i}.name`)}>${esc(name)}</b>${role ? `<small>${esc(role)}</small>` : ''}</div></div></article>`
          })
          .join('')
        body = `${head(desc)}<div class="ps-grid">${cards}</div>`
        break
      }
      case 'contact': {
        hasContact = true
        if (!contactAnchor) contactAnchor = `#${anchor}`
        const links = contactEntries(
          [...(Array.isArray(c.links) ? c.links : []), ...(Array.isArray(profile?.contactLinks) ? profile.contactLinks : [])],
          lang,
        )
        const rows = links
          .map(
            (k) =>
              `<a class="ps-contact-row" href="${esc(k.href)}" target="_blank" rel="noopener noreferrer"><i>${esc(k.icon)}</i><span>${esc(k.label)}</span></a>`,
          )
          .join('')
        const loc = firstText(lang, profile?.location)
        body = `${head(desc)}<div class="ps-contact">${rows}${
          loc ? `<div class="ps-contact-row"><i>⌖</i><span>${esc(loc)}</span></div>` : ''
        }</div>`
        break
      }
      case 'custom': {
        const paras = (Array.isArray(c.paragraphs) ? c.paragraphs : []).filter((p: any) => typeof p === 'string' && p.trim())
        const cards = (Array.isArray(c.cards) ? c.cards : [])
          .map((cd: any, i: number) => {
            const name = firstText(lang, cd?.title)
            const d = firstText(lang, cd?.description)
            const img = safeUrl(cd?.image)
            const href = safeUrl(cd?.linkUrl)
            const label = firstText(lang, cd?.linkLabel) || l.open
            if (!name && !d && !img) return ''
            return `<article class="ps-card">${img ? `<img${IM(`sec.${s.__key}.cards.${i}.image`)} src="${esc(img)}" alt="${esc(name)}" loading="lazy">` : ''}${
              name ? `<h3${F(`sec.${s.__key}.cards.${i}.title`)}>${esc(name)}</h3>` : ''
            }${d ? `<p${F(`sec.${s.__key}.cards.${i}.description`)}>${esc(d)}</p>` : ''}${
              href ? `<a class="ps-link"${LK(`sec.${s.__key}.cards.${i}.linkUrl`)} href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} →</a>` : ''
            }</article>`
          })
          .join('')
        body = `${head(desc)}${paras.length ? `<div class="ps-text">${paras.map((p: string) => `<p>${esc(p)}</p>`).join('')}</div>` : ''}${
          cards ? `<div class="ps-grid">${cards}</div>` : ''
        }`
        break
      }
      default:
        continue
    }
    navItems.push({ href: `#${anchor}`, label: title })
    parts.push(`<section class="wrap ps sx-${type}" id="${anchor}">${body}</section>`)
  }
  return { html: parts.join('\n'), navItems, hasContact, contactAnchor, firstProjectsAnchor }
}

// ---------------------------------------------------------------- tokens
function applyConditionals(html: string, flags: Record<string, boolean>): string {
  let out = html
  for (let pass = 0; pass < 4; pass += 1) {
    const next = out.replace(
      /\{\{#IF_([A-Z_]+)\}\}([\s\S]*?)\{\{\/IF_\1\}\}/g,
      (_m, key: string, body: string) => (flags[key] ? body : ''),
    )
    if (next === out) break
    out = next
  }
  return out
}

function fillTokens(html: string, tokens: Record<string, string>): string {
  return html.replace(/\{\{([A-Z0-9_]+)\}\}/g, (_m, key: string) => tokens[key] ?? '')
}

function renderHtmlTemplateBase(
  id: HtmlTemplateId,
  rawProfile: any,
  isFree: boolean,
  options: { editable?: boolean } = {},
): string {
  const editable = Boolean(options.editable)
  const profile = isFree ? stripLockedSectionsForFree(rawProfile) : rawProfile
  const lang: Lang = getPortfolioLang(profile?.appearance) === 'ar' ? 'ar' : 'en'
  const l = L[lang]
  const F = (path: string) => (editable ? ` data-f="${esc(path)}"` : '')

  const flat = flatSections(profile)
  const hero = flat.find((s) => String(s.sectionType).toLowerCase() === 'hero' && isSectionVisible(s))
  const heroC = hero?.content || {}
  const footerSec = flat.find((s) => String(s.sectionType).toLowerCase() === 'footer' && isSectionVisible(s))
  const footerC = footerSec?.content || {}
  const aboutSec = flat.find((s) => String(s.sectionType).toLowerCase() === 'about' && isSectionVisible(s))

  const name = firstText(lang, profile?.localized?.displayName, profile?.displayName, heroC.name, profile?.username)
  const title = firstText(lang, profile?.localized?.professionalTitle, profile?.professionalTitle, heroC.jobTitle, heroC.title, heroC.subtitle)
  const bio = firstText(lang, profile?.localized?.bio, profile?.bio, heroC.description, aboutSec?.content?.text)
  const avatar = safeUrl(profile?.avatarUrl || heroC.backgroundImage || '')
  const location = firstText(lang, profile?.location, profile?.city)
  const year = String(new Date().getFullYear())

  const ordered = byOrder(flat)
  const sec = renderSections(id, profile, ordered, lang, editable, isFree)

  const stats = (Array.isArray(aboutSec?.content?.stats) ? aboutSec!.content.stats : [])
    .map((s: any) => ({ v: firstText(lang, s?.value), n: firstText(lang, s?.label) }))
    .filter((s: any) => s.v)
    .slice(0, 4)

  const [line1, line2] = twoLines(name || ' ')
  const [titleLine1, titleLine2] = twoLines(title)
  const [heroWord1, heroWord2] = twoLines(title || name)

  const cta = Array.isArray(heroC.cta) ? heroC.cta.find((c: any) => c && c.label) : null
  const ctaHref = cta ? safeUrl(cta.target) : ''
  const ctaLabel = cta ? String(cta.label) : l.viewWork
  const ctaTarget = ctaHref || sec.firstProjectsAnchor
  const heroCtaHtml = ctaTarget ? `<a class="button" href="${esc(ctaTarget)}">${esc(ctaLabel)} <span>↗</span></a>` : ''

  const contacts = contactEntries(
    [
      ...(Array.isArray(profile?.contactLinks) ? profile.contactLinks : []),
      ...(Array.isArray(flat.find((s) => s.sectionType === 'contact')?.content?.links)
        ? flat.find((s) => s.sectionType === 'contact')!.content.links
        : []),
    ],
    lang,
  )
  const footerLinks = (Array.isArray(footerC.links) ? footerC.links : [])
    .map((k: any) => ({ label: firstText(lang, k?.label, k?.platform), href: safeUrl(k?.url) }))
    .filter((k: any) => k.label && k.href)

  const tagline = firstText(lang, footerC.headline, footerC.title, footerC.subheading, footerC.description)
  const common: Record<string, string> = {
    LANG: lang,
    DIR: lang === 'ar' ? 'rtl' : 'ltr',
    PAGE_TITLE: esc([name, title].filter(Boolean).join(' — ') || l.portfolio),
    META_DESC: esc((bio || title || name).slice(0, 160)),
    NAME: esc(name),
    HERO_IMG: esc(avatar),
    HERO_IMG_ATTR: editable ? 'data-img="profile.avatarUrl"' : '',
    YEAR: esc(year),
    COPYRIGHT_NOTE: esc(l.rights),
    SECTIONS: sec.html,
    HELLO: esc(l.hello),
    LETS_TALK: esc(l.letsTalk),
    BIO: bio ? `<span${F('profile.bio')}>${esc(bio)}</span>` : '',
    HERO_CTA: heroCtaHtml,
    LOCATION: esc(location),
    NAME_H1: `<span${F('profile.displayName')}>${esc(line1)}${line2 ? `<br>${esc(line2)}` : ''}</span>`,
  }

  const flags: Record<string, boolean> = {
    HERO_IMG: Boolean(avatar),
    STATS: stats.length > 0,
    CONTACT: sec.hasContact,
    LOCATION: Boolean(location),
    BIO: Boolean(bio),
    TITLE: Boolean(title),
    FOOTER_TAGLINE: Boolean(tagline),
    FOOTER_LINKS: footerLinks.length > 0,
    FOOTER_CONTACT: contacts.length + footerLinks.length > 0,
  }

  const footNavItems = [{ href: '#home', label: l.home }, ...sec.navItems].slice(0, 7)
  const contactHrefs = new Set(contacts.slice(0, 4).map((c) => c.href))
  const footContactLinks = [
    ...contacts.slice(0, 4).filter((c) => c.type !== 'location' || c.href).map((c) => `<a href="${esc(c.href)}">${esc(c.label)}</a>`),
    ...footerLinks.filter((k: any) => !contactHrefs.has(k.href)).map((k: any) => `<a href="${esc(k.href)}">${esc(k.label)}</a>`),
  ]
  const footerCommon: Record<string, string> = {
    SOCIAL_LINKS: contacts
      .filter((c) => c.type !== 'email' && c.type !== 'phone' && c.type !== 'whatsapp')
      .slice(0, 6)
      .map((c) => `<a href="${esc(c.href)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(c.label)}">${esc(c.icon)}</a>`)
      .join(' '),
    FOOTER_NAV: footNavItems.map((n) => `<a href="${esc(n.href)}">${esc(n.label)}</a>`).join(''),
    NAV_TITLE: esc(l.navigation),
    CONTACT_TITLE: esc(l.contact),
    FOOTER_CONTACT: footContactLinks.join(''),
  }
  flags.FOOTER_CONTACT = footContactLinks.length > 0

  if (id === 'rayhan') {
    const statsHtml = stats
      .map((s: any) => `<div class="metric"><strong>${esc(s.v)}</strong><span>${esc(s.n)}</span></div>`)
      .join('')
    const tokens: Record<string, string> = {
      ...common,
      BRAND_TOP: `<span${F('profile.displayName')} style="display:inline;color:inherit;font-weight:inherit">${esc(name || title)}</span>`,
      BRAND_TOP_SUB: esc(l.portfolio),
      HERO_BIGWORD: esc(heroWord1 || name || ' '),
      ROLE_LINES: title ? `<span${F('profile.professionalTitle')}>${esc(titleLine1)}${titleLine2 ? `<br>${esc(titleLine2)}` : ''}</span>` : '',
      STATS: statsHtml,
      FOOTER_TAGLINE: esc(tagline || title),
      ...footerCommon,
      FOOTER_LINKS: footerLinks.map((k: any) => `<a href="${esc(k.href)}" target="_blank" rel="noopener noreferrer">${esc(k.label)}</a>`).join(' · '),
      ROLE: esc(title || name),
      NAV_LINKS: [{ href: '#home', label: l.home }, ...sec.navItems].slice(0, 6).map((n) => `<a href="${esc(n.href)}">${esc(n.label)}</a>`).join(''),
      HERO_CTA: heroCtaHtml + (sec.contactAnchor ? `<a class="button ghost" href="${esc(sec.contactAnchor)}">${esc(l.letsTalk)} <span>↗</span></a>` : ''),
    }
    return fillTokens(applyConditionals(RAYHAN_HTML, flags), tokens)
  }

  // axel
  const navItems = [{ href: '#home', label: l.home }, ...sec.navItems].slice(0, 7)
  const tokens: Record<string, string> = {
    ...common,
    BRAND_UPPER: esc((name || l.portfolio).toUpperCase()),
    NAV_LINKS: navItems.map((n) => `<a href="${esc(n.href)}">${esc(n.label)}</a>`).join(''),
    NAME_LINES: `<span${F('profile.displayName')}>${esc(line1)}${line2 ? `<br>${esc(line2)}` : ''}</span>`,
    TITLE: title ? `<span${F('profile.professionalTitle')}>${esc(title)}</span>` : '',
    TITLE_PLAIN: esc(title || name),
    HERO_WORD1: esc(heroWord1 || name || ' '),
    HERO_WORD2: esc(heroWord2),
    INITIALS: esc(initials(name)),
    FOOTER_TAGLINE: esc(tagline || title),
    ...footerCommon,
    CONTACT_ANCHOR: esc(sec.contactAnchor || '#home'),
    PRIMARY_MAILTO: esc((contacts.find((c) => c.type === 'email') ?? contacts[0])?.href ?? '#'),
  }
  void initials
  return fillTokens(applyConditionals(AXEL_HTML, flags), tokens)
}

const THEME_CSS: Record<string, Record<'light' | 'dark', string>> = {
  axel: {
    light: '',
    dark: '',
  },
  rayhan: {
    dark: '',
    light: `html[data-theme=light]{--bg:#f6f1e9;--panel:#fff;--text:#17130e;--muted:#6a6155;--acc:#7a5a22;--line:rgba(23,19,14,.16)}
html[data-theme=light] .hero-word{-webkit-text-stroke-color:rgba(143,106,44,.3)}
html[data-theme=light] .hero-cta .button{color:#fff}
html[data-theme=light] .hero-cta .button.ghost{color:var(--text);border-color:rgba(23,19,14,.28)}
html[data-theme=light] .ps-card:hover{box-shadow:0 18px 40px rgba(0,0,0,.1)}`,
  },
}

export function renderHtmlTemplate(
  id: HtmlTemplateId,
  rawProfile: any,
  isFree: boolean,
  options: { editable?: boolean } = {},
): string {
  const html = renderHtmlTemplateBase(id, rawProfile, isFree, options)
  const ap = (rawProfile?.appearance || {}) as Record<string, any>
  const mode = String(ap.defaultColorMode || ap.colorMode || '')
  const base: 'light' | 'dark' = id === 'rayhan' ? 'dark' : 'light'
  const theme: 'light' | 'dark' = mode ? (mode.startsWith('dark') ? 'dark' : 'light') : base
  const css = THEME_CSS[id]?.[theme] || ''
  const withToggle = mode.includes('with-toggle') && ap.showThemeToggle !== false && !options.editable
  const key = `portfolio-theme-${String(rawProfile?.username || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '')}`
  let out = html.replace(/<html /, `<html data-theme="${theme}" `)
  {
    const styles = '<style id="ph-wrap">div,h1,h2,h3,h4,h5,p,li,a,span,small,strong,blockquote,figcaption,td{overflow-wrap:anywhere;word-break:break-word}</style>' + (css ? `<style id="ph-theme">${css}</style>` : '') +
      (withToggle ? '<style>.ph-tt{position:fixed;z-index:50;top:12px;inset-inline-end:12px;width:34px;height:34px;border-radius:50%;border:1px solid currentColor;background:transparent;color:inherit;font-size:15px;cursor:pointer;opacity:.8}</style>' : '')
    out = out.includes('</head>') ? out.replace('</head>', `${styles}</head>`) : styles + out
  }
  if (withToggle) {
    const script = `<style>[dir=rtl] .talk,[dir=rtl] .available{margin-inline-end:46px}</style><button class="ph-tt" type="button" aria-label="Toggle theme" onclick="var d=document.documentElement;var n=d.getAttribute('data-theme')==='dark'?'light':'dark';d.setAttribute('data-theme',n);try{localStorage.setItem('${key}',n)}catch(e){}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.4v2.2M12 19.4v2.2M4.4 4.4l1.6 1.6M18 18l1.6 1.6M2.4 12h2.2M19.4 12h2.2M4.4 19.6l1.6-1.6M18 6l1.6-1.6"/></svg></button><script>try{var s=localStorage.getItem('${key}');if(s==='light'||s==='dark')document.documentElement.setAttribute('data-theme',s)}catch(e){}</script>`
    out = out.includes('</body>') ? out.replace('</body>', `${script}</body>`) : out + script
  }
  return out
}

// ------------------------------------------------------- project detail page
/**
 * A project detail page rendered INSIDE the portfolio's own HTML template:
 * the template's header, theme, typography, buttons and footer are reused as
 * is; only the hero + sections are replaced by the project page content.
 * Header/footer anchors point back at the portfolio home (`/u/<name>#...`).
 */
export function renderHtmlProjectPage(
  id: HtmlTemplateId,
  rawProfile: any,
  isFree: boolean,
  projectPage: any,
  options: { inert?: boolean } = {},
): string {
  const full = renderHtmlTemplate(id, rawProfile, isFree, { editable: false })
  const lang: Lang = getPortfolioLang(rawProfile?.appearance) === 'ar' ? 'ar' : 'en'
  const username = typeof rawProfile?.username === 'string' ? rawProfile.username : ''
  const home = `/u/${username}`
  const cards = readProjectItemCards(projectPage?.content)
  const items: any[] = Array.isArray(projectPage?.items) ? projectPage.items : []
  const pageSlugs = new Set<string>(
    (Array.isArray(rawProfile?.projectPages) ? rawProfile.projectPages : [])
      .map((p: any) => (typeof p?.slug === 'string' ? p.slug : ''))
      .filter(Boolean),
  )
  const viewLabel = lang === 'ar' ? 'عرض' : 'View'
  const hrefFor = (item: any): string => {
    const raw = typeof item?.externalUrl === 'string' ? item.externalUrl.trim() : ''
    if (!raw) return ''
    if (item.type === 'page_link') {
      if (!/^[a-z0-9-]+$/i.test(raw) || !pageSlugs.has(raw)) return ''
      return `${home}/projects/${encodeURIComponent(raw)}`
    }
    const r2 = raw.match(/^\/api\/files\/r2\/([a-zA-Z0-9_-]+)$/)
    if (r2) return `/portfolio/viewer/${encodeURIComponent(r2[1])}`
    return safeUrl(raw)
  }
  const cardHtml = items
    .map((item, index) => {
      const meta: any = cards[index] || {}
      const title = firstText(lang, item?.title)
      const text = isProjectFileIconText(item?.textContent) ? '' : firstText(lang, item?.textContent)
      const img = safeUrl(item?.imageUrl)
      const videoUrl = safeUrl(meta.videoUrl || (String(meta.videoType || '').startsWith('video/') ? item?.externalUrl : ''))
      const href = videoUrl ? '' : hrefFor(item)
      const extras = (Array.isArray(meta.links) ? meta.links : [])
        .map((k: any) => ({ label: firstText(lang, k?.label), url: safeUrl(k?.url) }))
        .filter((k: any) => k.url)
      const media = videoUrl
        ? `<div class="ps-cover"><video src="${esc(videoUrl)}" controls playsinline preload="metadata" style="width:100%;display:block"></video></div>`
        : img && meta.cardVisual !== 'none' && meta.cardVisual !== 'file-icon'
          ? `<div class="ps-cover"><img src="${esc(img)}" alt="${esc(title)}" loading="lazy"></div>`
          : ''
      const external = (u: string) => (u.startsWith('/') ? '' : ' target="_blank" rel="noopener noreferrer"')
      const links = [
        href ? `<a class="button" href="${esc(href)}"${item?.type === 'page_link' ? '' : external(href)}>${esc(meta.linkLabel || (item?.type === 'external_link' && title ? title : viewLabel))} <span>↗</span></a>` : '',
        ...extras.map((k: any) => `<a class="button ghost" href="${esc(k.url)}"${external(k.url)}>${esc(k.label || k.url)} <span>↗</span></a>`),
      ].filter(Boolean).join('')
      // A bare link item (e.g. "Visit Website") is a button, not an empty card.
      if (!media && !text && href && !extras.length && item?.type === 'external_link') {
        return `<div class="ps-cta hero-cta" style="grid-column:1/-1">${links}</div>`
      }
      return `<article class="ps-card ps-proj">${media}<div class="ps-pbody">${title ? `<h3>${esc(title)}</h3>` : ''}${text ? `<p>${esc(text)}</p>` : ''}${links ? `<div class="hero-cta" style="margin-top:12px">${links}</div>` : ''}</div></article>`
    })
    .join('')
  const title = firstText(lang, projectPage?.title)
  const desc = firstText(lang, projectPage?.description)
  const back = projectPage?.showBackButton !== false
    ? `<a class="button ghost" href="${esc(home)}#projects" style="margin-bottom:18px"><span style="transform:scaleX(${lang === 'ar' ? 1 : -1});display:inline-block">↗</span> ${esc(projectPage?.backButtonLabel || (lang === 'ar' ? 'العودة للبورتفوليو' : 'Back to Portfolio'))}</a>`
    : ''
  const empty = lang === 'ar' ? 'لا توجد عناصر في هذه الصفحة بعد.' : 'No projects on this page yet.'
  const axelFix = id === 'axel' ? '<style>html[data-theme=dark] .button.ghost{color:var(--ink)}</style>' : ''
  const main = `<main>${axelFix}<section class="wrap ps" id="project-top" style="margin-top:0"><div class="ps-head">${back ? `<div class="hero-cta" style="flex:0 0 100%">${back}</div>` : ''}<h2>${esc(title)}</h2>${desc ? `<p>${esc(desc)}</p>` : ''}</div><div class="ps-grid ps-grid-proj">${cardHtml || `<p class="ps-text">${esc(empty)}</p>`}</div></section></main>`
  let out = full.replace(/<main>[\s\S]*<\/main>/, () => main)
  out = out.replace(/href="#/g, `href="${esc(home)}#`)
  // Builder preview: every link is inert (nothing navigates inside the frame).
  if (options.inert) out = out.replace(/<a ([^>]*?)href="[^"]*"/g, '<a $1href="#"')
  return out
}
