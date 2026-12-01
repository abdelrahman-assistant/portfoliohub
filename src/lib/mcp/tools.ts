/* eslint-disable @typescript-eslint/no-explicit-any */
import { randomUUID, randomBytes } from 'crypto'
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getAppUrl } from '@/lib/urls'
import { SECTION_CONTENT_SCHEMAS, SECTION_TYPES } from '@/lib/portfolio-schema'
import { TEMPLATE_IDS } from '@/lib/templates'
import { getEntitlements, canUseSection, isProTemplate } from '@/lib/entitlements'
import { getEffectiveLimits } from '@/lib/subscriptions'
import { FREE_ALLOWED_SECTIONS } from '@/lib/free-sections'
import { saveUpload, listUploads, MAX_IMAGE_BYTES } from '@/lib/local-media'
import {
  getOrCreateProfile,
  updatePortfolio,
  deleteSection,
  checkPublishable,
  publishProfile,
  unpublishProfile,
  deleteProjectPage,
} from '@/lib/actions/portfolio'

/**
 * Tool implementations. Each runs inside runAsUser(), so getCurrentUser() in
 * the existing builder server actions resolves to the token's user. Nothing
 * here takes a user id from the AI: ownership, plan limits (free vs paid
 * sections, Pro template, project/section caps) and the admin lock-out are the
 * builder's own checks. Template rendering is never touched.
 */

type Json = Record<string, any>

function fail(message: string): never {
  throw new Error(message)
}

async function loadProfile() {
  return (await getOrCreateProfile()) as any
}

async function save(profile: any, patch: Json) {
  const res: any = await updatePortfolio({ id: profile.id, expectedVersion: profile.version, ...patch } as any)
  if (!res?.success) {
    if (res?.conflict) fail('The portfolio was changed somewhere else (for example in the builder) while you were editing. Call get_portfolio again and retry.')
    fail(res?.error || 'Save failed')
  }
  return res
}

function homeOf(profile: any) {
  return (profile.pages || []).find((p: any) => p.slug === 'home')
}

function publicUrl(username: string) {
  return `${getAppUrl().replace(/\/+$/, '')}/u/${username}`
}

function summarize(profile: any) {
  const home = homeOf(profile)
  return {
    username: profile.username,
    status: profile.status,
    public_url: publicUrl(profile.username),
    version: profile.version,
    appearance: profile.appearance,
    localized: profile.localized,
    contact_links: profile.contactLinks,
    avatar_url: profile.avatarUrl,
    sections: (home?.sections || []).map((s: any) => ({
      id: s.id,
      type: s.sectionType,
      order: s.sectionOrder,
      visible: (s.settings as any)?.isVisible !== false,
      content: s.content,
    })),
    projects: (profile.projectPages || []).map((p: any) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      description: p.description,
      cover_image: p.coverImage,
      tags: p.tags,
      link_url: p.externalLink,
      link_label: p.linkLabel,
      show_in_projects: p.showInProjects,
      sort_order: p.sortOrder,
      items: (p.items || []).map((i: any) => ({
        id: i.id,
        type: i.type,
        title: i.title,
        url: i.externalUrl,
        text: i.textContent,
        image_url: i.imageUrl,
      })),
    })),
  }
}

const lstr = z.object({ en: z.string().optional(), ar: z.string().optional() })

// ---- guide -----------------------------------------------------------------

const EXAMPLES: Record<string, unknown> = {
  hero: { title: { en: 'Sara Ali', ar: 'سارة علي' }, subtitle: { en: 'Content writer', ar: 'كاتبة محتوى' } },
  about: { text: { en: 'I write ...', ar: 'أنا بكتب ...' } },
  skills: { skills: ['Copywriting', 'SEO', 'Research'] },
  experience: {
    heading: { en: 'Work Experience', ar: 'الخبرات العملية' },
    items: [{ jobTitle: 'Content Writer', companyName: 'Acme', startDate: '2022-01', endDate: '2024-03', description: 'What I did.' }],
  },
  education: { title: { en: 'Education', ar: 'التعليم' }, items: [{ title: 'BA Media', institution: 'Cairo University', date: '2018 - 2022' }] },
  services: { services: [{ title: 'Blog writing', description: '1000-word SEO articles' }] },
  testimonials: { title: { en: 'Testimonials', ar: 'آراء العملاء' }, items: [{ author: 'Client', role: 'CEO', body: 'Great work.' }] },
  footer: { headline: { en: 'Work with me', ar: 'تواصل معي' }, subheading: { en: "Let's talk.", ar: 'يلا نتكلم.' } },
}

function guide(ent: { isFree: boolean }, limits: Json) {
  return {
    what_this_is:
      'Portfolio Hub builds a public portfolio page from sections (home page) and project cards. You edit the signed-in customer\'s own portfolio only.',
    workflow: [
      '1. get_portfolio to see what exists. Never overwrite content you have not read.',
      '2. Ask the customer for what is missing (name, title, bio, experience, education, skills, services, projects, links, photo). Use only facts they give you. Do not invent employers, dates, clients or numbers.',
      '3. get_section_schema for a section type before writing it. Content is validated strictly: plain text only (no HTML), https/mailto/tel URLs.',
      '4. save_sections / update_profile / save_project. Show the customer a short summary of what changed.',
      '5. check_publish, then publish_portfolio ONLY when the customer asks to publish. Never publish on your own.',
    ],
    languages:
      'Text fields are bilingual {en, ar}. Fill the language(s) the customer uses; set appearance.defaultLanguage to "ar", "en" or "both". Write Arabic naturally, not translated word by word.',
    templates: TEMPLATE_IDS,
    template_notes: ['editorial-marketing is Pro only', 'Do not change the template unless the customer asks.'],
    section_types: SECTION_TYPES,
    free_plan_sections: FREE_ALLOWED_SECTIONS,
    your_plan: ent.isFree ? 'free' : 'paid',
    plan_limits: limits,
    plan_rules: ent.isFree
      ? 'This customer is on the free plan: only hero, about, projects and footer sections work, and project cards only (no standalone project pages). Do not promise more; tell them paid plans unlock the other sections.'
      : 'Paid plan: all section types and standalone project pages are available.',
    images: 'Images go to storage as files; only the served path is stored, never base64 anywhere. To add one: upload_image_from_url when it is already on the web, or create_upload_link (send the customer the link, then list_images) when they have the file on their device. Put the returned url into avatar_url, section image fields or project cover_image.',
    examples: EXAMPLES,
  }
}

// ---- section schema --------------------------------------------------------

function sectionSchema(type: string) {
  const schema: any = (SECTION_CONTENT_SCHEMAS as any)[type]
  if (!schema) fail(`Unknown section type ${type}`)
  try {
    return (z as any).toJSONSchema(schema, { unrepresentable: 'any', io: 'input' })
  } catch {
    return { note: 'Schema could not be rendered; use the example and get_portfolio for the shape.' }
  }
}

// ---- image upload ----------------------------------------------------------

function matchesMagic(buf: Buffer, mime: string): boolean {
  if (mime === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
  if (mime === 'image/png') return buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  if (mime === 'image/webp') return buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP'
  if (mime === 'image/gif') return buf.slice(0, 4).toString() === 'GIF8'
  return false
}

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const
const UPLOAD_CAP = Math.min(8 * 1024 * 1024, MAX_IMAGE_BYTES)

/** Shared save path for every image the MCP accepts: bytes hit disk storage,
 *  only the served path/URL is ever stored or returned. Never base64 in the DB. */
async function saveImageBytes(user: { id: string }, buffer: Buffer, filename: string, mimeType: string) {
  if (!buffer.length) fail('The image is empty')
  if (buffer.length > UPLOAD_CAP) fail('Image is larger than 8 MB')
  if (!matchesMagic(buffer, mimeType)) fail('The bytes are not really that image type')
  const file = new File([new Uint8Array(buffer)], filename || 'image', { type: mimeType })
  const saved = await saveUpload(user.id, file)
  await prisma.mediaFile
    .create({
      data: {
        userId: user.id,
        fileType: 'image',
        mimeType: saved.mimeType,
        filename: filename || saved.name,
        storedName: saved.name,
        path: `${user.id}/${saved.name}`,
        publicUrl: saved.url,
        storageProvider: 'local',
        visibility: 'public',
        uploadStatus: 'complete',
        size: saved.bytes,
        purpose: 'portfolio',
      },
    })
    .catch(() => {})
  return { url: saved.url, size: saved.bytes, mime_type: saved.mimeType }
}

// ---- fetch-by-URL with SSRF protection -------------------------------------

function isPublicIp(ip: string): boolean {
  const v = isIP(ip)
  if (v === 4) {
    const p = ip.split('.').map(Number)
    if (p[0] === 10 || p[0] === 127 || p[0] === 0) return false
    if (p[0] === 169 && p[1] === 254) return false
    if (p[0] === 172 && p[1] >= 16 && p[1] <= 31) return false
    if (p[0] === 192 && p[1] === 168) return false
    if (p[0] === 100 && p[1] >= 64 && p[1] <= 127) return false
    if (p[0] >= 224) return false
    if (p[0] === 192 && p[1] === 0 && p[2] === 0) return false
    if (p[0] === 192 && p[1] === 0 && p[2] === 2) return false
    if (p[0] === 198 && (p[1] === 51 || p[1] === 18)) return false
    if (p[0] === 203 && p[1] === 0 && p[2] === 113) return false
    if (p[0] === 192 && p[1] === 88 && p[2] === 99) return false
    return true
  }
  if (v === 6) {
    const s = ip.toLowerCase()
    if (s === '::1' || s === '::') return false
    if (s.startsWith('fc') || s.startsWith('fd')) return false // unique local
    if (s.startsWith('fe80')) return false // link-local
    if (s.startsWith('::ffff:')) return isPublicIp(s.slice(7)) // v4-mapped
    return true
  }
  return false
}

async function assertPublicHost(url: URL) {
  const host = url.hostname.toLowerCase()
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) fail('That host is not allowed')
  if (isIP(host)) {
    if (!isPublicIp(host)) fail('That address is not public')
    return
  }
  let records: { address: string }[]
  try {
    records = await lookup(host, { all: true })
  } catch {
    fail('The image host could not be resolved')
  }
  if (!records.length || records.some((r) => !isPublicIp(r.address))) fail('The image host resolves to a private address')
}

/** Download an image over the network with redirects capped and every hop
 *  re-validated against private/link-local targets. */
async function fetchImageFromUrl(rawUrl: string): Promise<{ buffer: Buffer; mimeType: string; filename: string }> {
  let current = rawUrl
  for (let hop = 0; hop < 4; hop++) {
    let url: URL
    try {
      url = new URL(current)
    } catch {
      fail('The URL is not valid')
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') fail('Only http(s) image URLs are allowed')
    await assertPublicHost(url)
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 15000)
    let res: Response
    try {
      res = await fetch(url, { redirect: 'manual', signal: ctrl.signal, headers: { 'user-agent': 'PortfolioHub-MCP/1.0' } })
    } catch {
      clearTimeout(timer)
      fail('The image could not be downloaded (timeout or network error)')
    }
    clearTimeout(timer)
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location')
      if (!loc) fail('The image URL redirects nowhere')
      current = new URL(loc, url).toString()
      continue
    }
    if (!res.ok) fail(`The image download failed (${res.status})`)
    const mime = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
    if (!IMAGE_MIMES.includes(mime as any)) fail(`That URL is not a JPEG/PNG/WebP/GIF image (got ${mime || 'unknown'})`)
    const len = Number(res.headers.get('content-length') || 0)
    if (len > UPLOAD_CAP) fail('Image is larger than 8 MB')
    const buffer = Buffer.from(await res.arrayBuffer())
    const filename = decodeURIComponent(url.pathname.split('/').pop() || 'image').slice(0, 80) || 'image'
    return { buffer, mimeType: mime, filename }
  }
  fail('The image URL redirects too many times')
}

export type ToolDef = {
  name: string
  description: string
  shape: Record<string, z.ZodTypeAny>
  run: (args: any, user: { id: string; email: string | null }) => Promise<unknown>
}

export const TOOLS: ToolDef[] = [
  {
    name: 'get_portfolio_guide',
    description:
      'Call this first. Explains how Portfolio Hub portfolios work, the workflow to follow, section types, templates, and what this customer\'s plan allows.',
    shape: {},
    run: async (_a, user) => {
      const ent = await getEntitlements(user.id)
      return guide(ent, await getEffectiveLimits(user.id))
    },
  },
  {
    name: 'get_section_schema',
    description: 'JSON schema and an example for one section type\'s content. Read it before writing that section.',
    shape: { type: z.enum(SECTION_TYPES as [string, ...string[]]) },
    run: async (a) => ({ type: a.type, example: EXAMPLES[a.type] ?? null, schema: sectionSchema(a.type) }),
  },
  {
    name: 'get_portfolio',
    description:
      'The customer\'s current portfolio: profile text, appearance, contact links, every home-page section with its content, and projects. Creates an empty portfolio on first use.',
    shape: {},
    run: async () => summarize(await loadProfile()),
  },
  {
    name: 'account_status',
    description: 'Plan (free or paid), limits, and how much of them the portfolio uses.',
    shape: {},
    run: async (_a, user) => {
      const [ent, limits, profile] = await Promise.all([getEntitlements(user.id), getEffectiveLimits(user.id), loadProfile()])
      const home = homeOf(profile)
      return {
        plan: ent.isFree ? 'free' : 'paid',
        subscription_state: ent.state,
        limits,
        usage: { sections: (home?.sections || []).length, projects: (profile.projectPages || []).length },
        status: profile.status,
        public_url: publicUrl(profile.username),
      }
    },
  },
  {
    name: 'update_profile',
    description:
      'Update the name, bio, job title, location, username, avatar, contact links and default language. Only the fields you pass change. contact_links replaces the whole list when given.',
    shape: {
      display_name: lstr.optional(),
      bio: lstr.optional(),
      professional_title: lstr.optional(),
      location: lstr.optional(),
      username: z.string().optional().describe('Public URL name, lowercase letters, digits and dashes'),
      avatar_url: z.string().optional().describe('URL from upload_image'),
      default_language: z.enum(['ar', 'en', 'both']).optional(),
      contact_links: z
        .array(
          z.object({
            type: z.enum(['whatsapp', 'phone', 'email', 'linkedin', 'facebook', 'instagram', 'x', 'behance', 'github', 'website']),
            value: z.string().describe('Phone number, email, or full https URL depending on type'),
          }),
        )
        .optional(),
    },
    run: async (a) => {
      const profile = await loadProfile()
      const patch: Json = {}
      const localized: Json = { ...(profile.localized || {}) }
      let localizedChanged = false
      for (const [arg, key] of [['display_name', 'displayName'], ['bio', 'bio'], ['professional_title', 'professionalTitle'], ['location', 'location']] as const) {
        if (a[arg]) {
          localized[key] = { ...(localized[key] || { en: '', ar: '' }), ...a[arg] }
          localizedChanged = true
        }
      }
      if (localizedChanged) patch.localized = localized
      if (a.username) patch.username = a.username
      if (a.avatar_url !== undefined) patch.avatarUrl = a.avatar_url
      if (a.default_language) patch.appearance = { ...(profile.appearance || {}), defaultLanguage: a.default_language }
      if (a.contact_links) {
        patch.contactLinks = a.contact_links.map((l: any, i: number) => ({ id: `c${i + 1}`, type: l.type, platform: l.type, value: l.value }))
      }
      if (!Object.keys(patch).length) fail('Nothing to update')
      await save(profile, patch)
      return summarize(await loadProfile())
    },
  },
  {
    name: 'set_appearance',
    description:
      'Change the look: template, light/dark, colours, font. Only fields you pass change. Do not change the template unless the customer asks.',
    shape: {
      template: z.enum(TEMPLATE_IDS as unknown as [string, ...string[]]).optional(),
      color_mode: z.enum(['light', 'dark']).optional(),
      primary_color: z.string().optional().describe('Hex like #2563eb'),
      accent_color: z.string().optional(),
      font: z.string().optional().describe('A Google font name, for example Cairo or Inter'),
      show_theme_toggle: z.boolean().optional(),
    },
    run: async (a, user) => {
      const profile = await loadProfile()
      const next: Json = { ...(profile.appearance || {}) }
      if (a.template) {
        if (isProTemplate(a.template)) {
          const ent = await getEntitlements(user.id)
          if (ent.isFree) fail('The Editorial template needs a paid plan.')
        }
        next.template = a.template
      }
      if (a.color_mode) next.colorMode = a.color_mode
      if (a.primary_color) next.primaryColor = a.primary_color
      if (a.accent_color) next.accentColor = a.accent_color
      if (a.font) next.font = a.font
      if (a.show_theme_toggle !== undefined) next.showThemeToggle = a.show_theme_toggle
      await save(profile, { appearance: next })
      return { appearance: (await loadProfile()).appearance }
    },
  },
  {
    name: 'save_sections',
    description:
      'Create or update home-page sections. For each entry give the type and its content (see get_section_schema). If a section of that type exists it is updated (full content replace, or shallow merge with merge=true); otherwise it is created at the end. Locked sections on the free plan are rejected.',
    shape: {
      sections: z
        .array(
          z.object({
            type: z.enum(SECTION_TYPES as [string, ...string[]]),
            id: z.string().optional().describe('Target a specific existing section (needed when a type appears twice)'),
            content: z.record(z.string(), z.any()),
            merge: z.boolean().optional().describe('Merge top-level keys into the existing content instead of replacing it'),
            visible: z.boolean().optional(),
            order: z.number().int().min(0).max(1000).optional(),
          }),
        )
        .min(1)
        .max(14),
    },
    run: async (a, user) => {
      const ent = await getEntitlements(user.id)
      const profile = await loadProfile()
      const existing: any[] = homeOf(profile)?.sections || []
      let nextOrder = existing.reduce((m, s) => Math.max(m, s.sectionOrder ?? 0), 0) + 1
      const entries: any[] = []
      for (const s of a.sections) {
        if (!canUseSection(ent, s.type)) fail(`The "${s.type}" section needs a paid plan. Free plan sections: ${FREE_ALLOWED_SECTIONS.join(', ')}.`)
        const target = s.id ? existing.find((e) => e.id === s.id) : existing.find((e) => e.sectionType === s.type)
        if (s.id && !target) fail(`Section id ${s.id} was not found in this portfolio`)
        if (target && target.sectionType !== s.type) fail(`Section ${s.id} is a "${target.sectionType}" section, not "${s.type}"`)
        const base = target?.content && typeof target.content === 'object' ? (target.content as Json) : {}
        const settings = { ...((target?.settings as Json) || {}) }
        if (s.visible !== undefined) settings.isVisible = s.visible
        else if (settings.isVisible === undefined) settings.isVisible = true
        entries.push({
          id: target?.id ?? `new-${randomUUID()}`,
          sectionType: s.type,
          sectionOrder: s.order ?? target?.sectionOrder ?? nextOrder++,
          content: s.merge && target ? { ...base, ...s.content } : s.content,
          settings,
        })
      }
      await save(profile, { sections: entries })
      return summarize(await loadProfile()).sections
    },
  },
  {
    name: 'reorder_sections',
    description: 'Set the order of home-page sections. Pass section ids in the order they should appear; unlisted sections follow.',
    shape: { section_ids: z.array(z.string()).min(1).max(30) },
    run: async (a) => {
      const profile = await loadProfile()
      const existing: any[] = homeOf(profile)?.sections || []
      const byId = new Map(existing.map((s) => [s.id, s]))
      for (const id of a.section_ids) if (!byId.has(id)) fail(`Section id ${id} was not found in this portfolio`)
      const rest = existing.filter((s) => !a.section_ids.includes(s.id)).sort((x, y) => x.sectionOrder - y.sectionOrder)
      const ordered = [...a.section_ids.map((id: string) => byId.get(id)), ...rest]
      const entries = ordered.map((s, i) => ({ id: s.id, sectionType: s.sectionType, sectionOrder: i + 1, content: s.content ?? {}, settings: s.settings ?? {} }))
      await save(profile, { sections: entries })
      return summarize(await loadProfile()).sections.map((s: any) => ({ id: s.id, type: s.type, order: s.order }))
    },
  },
  {
    name: 'delete_section',
    description: 'Delete one home-page section by id. Ask the customer first; this cannot be undone.',
    shape: { section_id: z.string() },
    run: async (a) => {
      const profile = await loadProfile()
      const existing: any[] = homeOf(profile)?.sections || []
      if (!existing.some((s) => s.id === a.section_id)) fail('Section not found in this portfolio')
      const res: any = await deleteSection(a.section_id)
      if (res && res.success === false) fail(res.error || 'Delete failed')
      return { deleted: a.section_id }
    },
  },
  {
    name: 'save_project',
    description:
      'Create or update a project card shown in the Projects section. Pass id to update an existing project (from get_portfolio), omit it to create one. Fields you omit stay as they are on update.',
    shape: {
      id: z.string().optional(),
      title: z.string().min(1).max(200),
      description: z.string().max(2000).optional(),
      cover_image: z.string().optional().describe('URL from upload_image'),
      tags: z.array(z.string().max(40)).max(12).optional(),
      link_url: z.string().optional().describe('https URL of the live project'),
      link_label: z.string().max(60).optional(),
      links: z
        .array(z.object({ title: z.string().max(120), url: z.string() }))
        .max(10)
        .optional()
        .describe('Extra buttons, replaces the existing list when given'),
    },
    run: async (a) => {
      const profile = await loadProfile()
      const all: any[] = profile.projectPages || []
      const target = a.id ? all.find((p) => p.id === a.id) : null
      if (a.id && !target) fail('Project not found in this portfolio')
      if (target && target.showInProjects === false) fail('That is a standalone content page, not a project card. Edit it in the builder.')

      // updatePortfolio treats the projects list as the full set (omitted rows are
      // deleted), so send every existing row back exactly as the builder does.
      const carry = (p: any) => ({
        ...p,
        linkType: (p.content as any)?.linkType || 'none',
        linkedPageSlug: (p.content as any)?.linkedPageSlug || null,
        items: (p.items || []).map((i: any) =>
          i.type === 'page_link' ? { ...i, linkType: 'page', linkedPageSlug: i.externalUrl, linkLabel: i.title } : i,
        ),
      })
      const nextItems =
        a.links !== undefined
          ? a.links.map((l: any, idx: number) => ({ type: 'external_link', title: l.title, externalUrl: l.url, sortOrder: idx }))
          : undefined
      const edited: Json = target
        ? {
            ...carry(target),
            title: a.title,
            ...(a.description !== undefined && { description: a.description }),
            ...(a.cover_image !== undefined && { coverImage: a.cover_image }),
            ...(a.tags !== undefined && { tags: a.tags }),
            ...(a.link_url !== undefined && { externalLink: a.link_url }),
            ...(a.link_label !== undefined && { linkLabel: a.link_label }),
            ...(nextItems && { items: nextItems }),
          }
        : {
            id: `new-${randomUUID()}`,
            title: a.title,
            description: a.description ?? null,
            coverImage: a.cover_image ?? null,
            tags: a.tags ?? [],
            externalLink: a.link_url ?? null,
            linkLabel: a.link_label ?? null,
            showInProjects: true,
            sortOrder: all.length,
            items: nextItems ?? [],
          }
      const projects = target ? all.map((p) => (p.id === target.id ? edited : carry(p))) : [...all.map(carry), edited]
      const res = await save(profile, { projects })
      const fresh = summarize(await loadProfile()).projects
      const saved = (res.savedProjects || []).find((p: any) => (target ? p.id === target.id : p.tempId === edited.id))
      return { saved_id: saved?.id ?? null, projects: fresh }
    },
  },
  {
    name: 'delete_project',
    description: 'Delete one project card by id. Ask the customer first; this cannot be undone.',
    shape: { project_id: z.string() },
    run: async (a) => {
      const res: any = await deleteProjectPage(a.project_id)
      if (!res?.success) fail(res?.error || 'Delete failed')
      return { deleted: a.project_id }
    },
  },
  {
    name: 'upload_image_from_url',
    description:
      'Upload an image that is already on the web: give its https URL and the server downloads it straight into the customer\'s storage (no base64 needed). Use this whenever the image has a URL. Returns the stored image URL for avatar_url, section images or project cover_image.',
    shape: {
      url: z.string().describe('Public https URL of the image (JPEG, PNG, WebP or GIF, up to 8 MB)'),
    },
    run: async (a, user) => {
      const { buffer, mimeType, filename } = await fetchImageFromUrl(String(a.url ?? ''))
      return saveImageBytes(user, buffer, filename, mimeType)
    },
  },
  {
    name: 'create_upload_link',
    description:
      'Get a one-time upload link (valid 30 minutes) for when the customer has the image file on their own device, for example a photo they attached to this chat. Send them the link, they pick the file there, then call list_images to get the new image URL. Never try to write a large image out as base64 yourself.',
    shape: {},
    run: async (_a, user) => {
      const token = randomBytes(24).toString('base64url')
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000)
      await prisma.mcpUploadLink.create({ data: { token, userId: user.id, expiresAt } })
      return {
        upload_url: `${getAppUrl().replace(/\/+$/, '')}/mcp-upload/${token}`,
        expires_in_minutes: 30,
        note: 'Send this link to the customer. After they upload, call list_images to see the new image.',
      }
    },
  },
  {
    name: 'list_images',
    description: 'Images this customer already uploaded (newest first).',
    shape: {},
    run: async (_a, user) => (await listUploads(user.id)).slice(0, 50),
  },
  {
    name: 'check_publish',
    description: 'Whether the portfolio can be published and what is missing.',
    shape: {},
    run: async () => checkPublishable(),
  },
  {
    name: 'publish_portfolio',
    description: 'Make the portfolio public at its URL. Only call this when the customer explicitly asks to publish.',
    shape: { confirmed_by_customer: z.literal(true).describe('Must be true: the customer asked to publish') },
    run: async () => {
      const res: any = await publishProfile()
      if (!res?.success) fail(res?.error || 'Publish failed')
      const profile = await loadProfile()
      return { published: true, public_url: publicUrl(profile.username) }
    },
  },
  {
    name: 'unpublish_portfolio',
    description: 'Take the portfolio offline (back to draft). Only when the customer asks.',
    shape: { confirmed_by_customer: z.literal(true) },
    run: async () => {
      const res: any = await unpublishProfile()
      if (!res?.success) fail(res?.error || 'Unpublish failed')
      return { published: false }
    },
  },
]

export const MCP_INSTRUCTIONS =
  'Portfolio Hub builds a customer\'s public portfolio. Call get_portfolio_guide first, then get_portfolio. Use only facts the customer gives you, show them what you will change, and publish only when they ask. You can only reach this one customer\'s own portfolio.'
