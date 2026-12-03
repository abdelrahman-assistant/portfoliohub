/* eslint-disable @typescript-eslint/no-explicit-any */
'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'
import { ensurePersonalWorkspace } from '@/lib/workspaces'
import { validateUsername } from '@/lib/portfolio'
import { validateSections, validateProjects, validateProfileExtras } from '@/lib/portfolio-schema'
import { sanitizeUrl } from '@/lib/urls'
import { resolveTemplateId } from '@/lib/templates'
import { Prisma } from '@prisma/client'

async function requireUserWithWorkspace() {
  const user = await getCurrentUser()
  if (!user) throw new Error('Unauthorized')
  if (user.isAdmin) throw new Error('Forbidden: admin accounts cannot use the builder')

  // Auto-create a personal workspace on first builder use so users never
  // land on a dead-end. There is no /workspace route in this project.
  await ensurePersonalWorkspace(user.id, user.displayName || user.email?.split('@')[0] || 'My')

  return user
}

export async function getOrCreateProfile() {
  const user = await requireUserWithWorkspace()

  let profile = await prisma.userProfile.findUnique({
    where: { userId: user.id },
    include: {
      pages: {
        include: { sections: { orderBy: { sectionOrder: 'asc' } } },
        orderBy: { pageOrder: 'asc' },
      },
      projectPages: {
        include: { items: { orderBy: { sortOrder: 'asc' } } },
        orderBy: { sortOrder: 'asc' }
      }
    },
  })

  // Profile retrieval is intentionally read-only: existing customer profiles
  // are returned exactly as stored. Legacy section initialization/cleanup is
  // not performed during a read request.
  // Transform items to include linkType/linkedPageSlug from DB fields
  if (profile?.projectPages) {
    for (const pp of profile.projectPages) {
      const content = (pp.content as any) || {}
      // Set page-level linkType from content
      ;(pp as any).linkType = content.linkType || 'none'
      ;(pp as any).linkedPageSlug = content.linkedPageSlug || null
      // Transform items
      if (pp.items) {
        for (const item of pp.items) {
          if (item.type === 'page_link') {
            ;(item as any).linkType = 'page'
            ;(item as any).linkedPageSlug = item.externalUrl
            ;(item as any).linkLabel = item.title
          } else {
            ;(item as any).linkType = 'none'
            ;(item as any).linkedPageSlug = null
          }
        }
      }
    }
  }

  if (!profile) {
    // Generate a default URL-safe username
    const baseUsername = (user.displayName || user.email?.split('@')[0] || 'user')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
    
    let username = baseUsername
    let counter = 1
    while (await prisma.userProfile.findUnique({ where: { username } })) {
      username = `${baseUsername}${counter}`
      counter++
    }

    const profileData: Prisma.UserProfileUncheckedCreateInput = {
        userId: user.id,
        username,
        displayName: user.displayName || '',
        appearance: {
          colorMode: 'dark',
          theme: 'minimal',
          font: 'Cairo',
          primaryColor: '#38BDF8',
          accentColor: '#818CF8',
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
          outlineColor: '#38BDF8',
        } as Prisma.InputJsonValue,
        localized: {
          displayName: { en: user.displayName || '', ar: '' },
          bio: { en: '', ar: '' },
          professionalTitle: { en: '', ar: '' }
        } as Prisma.InputJsonValue,
        contactLinks: [] as Prisma.InputJsonValue,
        pages: {
          create: {
            title: 'Home',
            slug: 'home',
            sections: {
              create: [
                { sectionType: 'hero', sectionOrder: 1, content: { title: {en: '', ar: ''}, subtitle: {en: '', ar: ''} } as Prisma.InputJsonValue, settings: { isVisible: true } as Prisma.InputJsonValue },
                { sectionType: 'about', sectionOrder: 2, content: { text: {en: '', ar: ''} } as Prisma.InputJsonValue, settings: { isVisible: true } as Prisma.InputJsonValue },
                { sectionType: 'experience', sectionOrder: 3, content: { heading: {en: 'Work Experience', ar: 'الخبرات العملية'}, description: {en: 'A journey through my professional career', ar: 'رحلتي في مسيرتي المهنية'}, items: [] } as Prisma.InputJsonValue, settings: { isVisible: true } as Prisma.InputJsonValue },
                { sectionType: 'education', sectionOrder: 4, content: { title: {en: 'Education', ar: 'التعليم'}, description: {en: '', ar: ''}, items: [] } as Prisma.InputJsonValue, settings: { isVisible: true } as Prisma.InputJsonValue },
                { sectionType: 'skills', sectionOrder: 5, content: { skills: [] } as Prisma.InputJsonValue, settings: { isVisible: true } as Prisma.InputJsonValue },
                { sectionType: 'services', sectionOrder: 6, content: { items: [] } as Prisma.InputJsonValue, settings: { isVisible: true } as Prisma.InputJsonValue },
                { sectionType: 'projects', sectionOrder: 7, content: { title: {en: 'Projects', ar: 'المشاريع'} } as Prisma.InputJsonValue, settings: { isVisible: true } as Prisma.InputJsonValue },
                { sectionType: 'testimonials', sectionOrder: 8, content: { title: {en: 'Testimonials', ar: 'آراء العملاء'}, subtitle: {en: 'What clients say', ar: 'ماذا يقول العملاء'}, icon: 'message', items: [] } as Prisma.InputJsonValue, settings: { isVisible: true } as Prisma.InputJsonValue },
                { sectionType: 'footer', sectionOrder: 9, content: { headline: {en: 'Work with me', ar: 'تواصل معي'}, subheading: {en: "Let's build something great together.", ar: 'دعنا نبني شيئاً رائعاً معاً.'}, links: [] } as Prisma.InputJsonValue, settings: { isVisible: true } as Prisma.InputJsonValue },
              ]
            }
          }
        }
      }
    const profileInclude = {
      pages: {
        include: { sections: { orderBy: { sectionOrder: 'asc' as const } } },
        orderBy: { pageOrder: 'asc' as const },
      },
      projectPages: {
        include: { items: { orderBy: { sortOrder: 'asc' as const } } },
        orderBy: { sortOrder: 'asc' as const }
      }
    }
    try {
      profile = await prisma.userProfile.create({ data: profileData, include: profileInclude })
    } catch (err: any) {
      if (err?.code !== 'P2002') throw err
      // Lost a creation race (two tabs opened at once) or a username race:
      // whoever won owns this user's row — otherwise retry once suffixed.
      const raced = await prisma.userProfile.findUnique({ where: { userId: user.id }, include: profileInclude })
      if (raced) {
        profile = raced
      } else {
        profile = await prisma.userProfile.create({
          data: { ...profileData, username: `${username}-${Math.floor(1000 + Math.random() * 9000)}` },
          include: profileInclude,
        })
      }
    }
  }

  return profile
}

export async function updatePortfolio(data: {
  id: string,
  username?: string,
  avatarUrl?: string,
  appearance?: any,
  localized?: any,
  contactLinks?: any,
  sections?: any[],
  projects?: any[],
  expectedVersion?: number,
}) {
  try {
    // Hot path: a workspace is only needed to CREATE a profile, never to save
    // an existing one. Skipping the bootstrap removes a remote lookup from
    // every single save.
    const user = await getCurrentUser()
    if (!user) throw new Error('Unauthorized')
    if (user.isAdmin) throw new Error('Forbidden: admin accounts cannot use the builder')

    // Subscription state must be resolved server-side; never trust the browser.
    const { getEntitlements } = await import('@/lib/entitlements')
    const ent = await getEntitlements(user.id)
    const isFree = ent.isFree

    // Hard server-side entitlement guard for Free users: drop any paid-only
    // sections from the incoming payload and block new standalone project pages.
    // Existing customer content already in the DB is preserved (we simply do
    // not overwrite it from this request).
    if (isFree) {
      if (Array.isArray(data.sections)) {
        const { isSectionLockedForFree } = await import('@/lib/free-sections')
        data.sections = (data.sections as any[]).filter(
          (s) => !(s && typeof s.sectionType === 'string' && isSectionLockedForFree(s.sectionType)),
        )
      }
      if (Array.isArray(data.projects)) {
        data.projects = (data.projects as any[]).filter((p) => {
          const id = typeof p?.id === 'string' ? p.id : ''
          // Free users may create new project CARDS (showInProjects !== false)
          // but never new standalone content pages.
          if (id.startsWith('new-') && p?.showInProjects === false) return false
          return true
        })
      }
    }

    // Ownership anchor: never trust the client-supplied `data.id`. Every
    // relation write is scoped to THIS user's own profile row.
    const own = await prisma.userProfile.findUnique({
      where: { userId: user.id },
      select: { id: true, username: true, version: true, appearance: true },
    })
    if (!own) {
      return { success: false, error: 'Profile not found' }
    }

    // Sanitize JSON extras with silent per-field fallback (legacy rows safe).
    const extras = validateProfileExtras({
      appearance: data.appearance,
      localized: data.localized,
      contactLinks: data.contactLinks,
    })

    // Pro-only template guard (server-side entitlement enforcement). The
    // template key rides inside `appearance`, so this is the ONLY choke point
    // between any save path and the stored value: bulk saves, crafted direct
    // requests and generic JSON updates all flow through here and are rejected
    // as a WHOLE (no partial failure) when a Free plan requests a Pro
    // template. Classic + unknown values always pass; nothing else is touched,
    // so a rejection can never destroy or overwrite existing appearance data.
    if (data.appearance && typeof data.appearance === 'object' && 'template' in data.appearance) {
      const { canUseTemplate } = await import('@/lib/entitlements')
      const requestedTemplate = resolveTemplateId((data.appearance as Record<string, unknown>).template)
      const storedTemplate = resolveTemplateId((own.appearance as Record<string, unknown> | null)?.template)
      // A downgraded owner may keep saving non-template edits while their
      // existing Pro template remains selected. Activation or switching to a
      // Pro template still requires a paid entitlement.
      const keepsExistingProTemplate =
        requestedTemplate === 'editorial-marketing' && storedTemplate === 'editorial-marketing'
      if (!canUseTemplate(ent, requestedTemplate) && !keepsExistingProTemplate) {
        return {
          success: false,
          error: 'The Editorial Marketing template requires a Pro subscription',
          code: 'PRO_TEMPLATE_REQUIRED',
        }
      }
    }

    // Content validation (Sprint F1): per-type schemas with field paths;
    // rejects bad URLs, oversize text and overfull arrays while tolerating
    // legacy unknown keys so old drafts never block a save.
    const sectionsCheck = validateSections(data.sections)
    if (!sectionsCheck.ok) {
      return { success: false, error: sectionsCheck.error || 'Invalid sections' }
    }
    const projectsCheck = validateProjects(data.projects)
    if (!projectsCheck.ok) {
      return { success: false, error: projectsCheck.error || 'Invalid projects' }
    }

    const username = data.username?.toLowerCase().trim() || undefined
    if (username && username !== own.username) {
      const problem = validateUsername(username)
      if (problem) {
        return { success: false, error: problem }
      }
      const existing = await prisma.userProfile.findUnique({
        where: { username },
        select: { userId: true },
      })
      if (existing && existing.userId !== user.id) {
        return { success: false, error: 'Username is already taken' }
      }
    }

    // Global safety caps on every save (plan Phase 5 §18): 30 sections,
    // 50 projects, 60 gallery items. Plan limits apply at publish.
    const sectionCount = data.sections?.length || 0
    const projectCount = Array.isArray(data.projects) ? data.projects.length : 0
    if (sectionCount > 30 || projectCount > 50) {
      return { success: false, error: 'Content exceeds safety caps (30 sections / 50 projects)' }
    }

    // Without `expectedVersion` the save is an unconditional overwrite.
    // Optimistic concurrency is enforced by a single guarded UPDATE at the
    // END of the transaction: a stale writer bumps 0 rows, throws, and every
    // prior write in this transaction rolls back — so the version can never
    // advance without the content it describes (the old failure mode that
    // left clients stuck in the conflict modal).
    const conflictError = (currentVersion?: number) => {
      const err = new Error('VERSION_CONFLICT')
      ;(err as Error & { currentVersion?: number }).currentVersion = currentVersion
      return err
    }

    let savedSections: { id: string; tempId?: string }[] = []
    let savedProjects: { id: string; tempId?: string; slug: string; title: string }[] = []
    let version = own.version

    try {
      const result = await prisma.$transaction(async (tx) => {
        const sectionsOut: { id: string; tempId?: string }[] = []
        const projectsOut: { id: string; tempId?: string; slug: string; title: string }[] = []

        // ---- Sections ---------------------------------------------------
        // (home page only for now). Client temp ids (`new-…`, same convention
        // as project pages) are CREATED; everything else is updated in place.
        // Unchanged rows are skipped so a one-field edit writes one row.
        if (data.sections && data.sections.length > 0) {
          const homePage = await tx.profilePage.findFirst({
            where: { profileId: own.id, slug: 'home' },
            select: { id: true },
          })
          if (homePage) {
            const existingSections = await tx.pageSection.findMany({
              where: { pageId: homePage.id },
            })
            const byId = new Map(existingSections.map((s) => [s.id, s]))

            for (const sec of data.sections) {
              if (!sec.id) continue
              const secSettings = (sec.settings as any) || {}
              if (sec.visible !== undefined) {
                secSettings.isVisible = sec.visible
              }

              if (sec.sectionType === 'clients' && sec.content && typeof sec.content === 'object') {
                const c = sec.content as any
                const rawItems = Array.isArray(c.items) ? c.items : []
                sec.content = {
                  ...c,
                  items: rawItems.map((item: any) => {
                    const cleanUrl = item?.url ? sanitizeUrl(item.url) : ''
                    const httpUrl = /^https?:\/\//i.test(cleanUrl) ? cleanUrl : ''
                    const cleanLogo = item?.logoUrl ? sanitizeUrl(item.logoUrl) : ''
                    const httpLogo = /^https?:\/\//i.test(cleanLogo) ? cleanLogo : ''
                    return {
                      ...item,
                      url: httpUrl,
                      logoUrl: httpLogo,
                    }
                  }),
                }
              }

              if (typeof sec.id === 'string' && sec.id.startsWith('new-')) {
                const created = await tx.pageSection.create({
                  data: {
                    pageId: homePage.id,
                    sectionType: sec.sectionType || 'custom',
                    sectionOrder: sec.sectionOrder ?? 0,
                    content: sec.content ?? {},
                    settings: secSettings,
                  },
                })
                sectionsOut.push({ id: created.id, tempId: sec.id })
                continue
              }

              const prev = byId.get(sec.id)
              // Scoped to the caller's own page — a foreign section id is skipped.
              if (!prev) continue

              const nextOrder = sec.sectionOrder ?? prev.sectionOrder
              const unchanged =
                prev.sectionOrder === nextOrder &&
                JSON.stringify(prev.content ?? {}) === JSON.stringify(sec.content ?? {}) &&
                JSON.stringify(prev.settings ?? {}) === JSON.stringify(secSettings)
              if (unchanged) continue

              await tx.pageSection.updateMany({
                where: { id: sec.id, page: { profileId: own.id } },
                data: {
                  sectionOrder: sec.sectionOrder,
                  content: sec.content,
                  settings: secSettings,
                },
              })
            }
          }
        }

        // ---- Project pages (cards + content pages) ----------------------
        if (data.projects) {
          const VALID_TYPES = [
            'workspace_strategy',
            'workspace_content',
            'workspace_media',
            'external_link',
            'external_text',
            'external_image',
          ]

          const existingProjects = await tx.projectPage.findMany({
            where: { profileId: own.id },
            select: { id: true, slug: true, showInProjects: true },
          })
          const ownProjectIds = new Set(existingProjects.map((p) => p.id))
          // Free users may edit cards but never standalone content pages.
          const standaloneIds = new Set(
            existingProjects.filter((p) => p.showInProjects === false).map((p) => p.id),
          )

          const planned = data.projects
            .map((proj: any) => {
              const isTempId = typeof proj.id === 'string' && proj.id.startsWith('new-')
              // Foreign or stale id — never touch another profile's project row.
              if (proj.id && !isTempId && !ownProjectIds.has(proj.id)) return null
              // Free users: ignore updates to existing standalone project pages.
              if (isFree && !isTempId && standaloneIds.has(proj.id)) return null
              return { proj, isTempId }
            })
            .filter((p: { proj: any; isTempId: boolean } | null): p is { proj: any; isTempId: boolean } => !!p)

          // Deletions first: frees slugs before any insert/update below.
          const keptRealIds = new Set(
            planned.filter((p) => !p.isTempId).map((p) => p.proj.id)
          )
          const removedIds = [...ownProjectIds].filter(
            // Never delete a downgraded user's standalone page by omission.
            (id) => !keptRealIds.has(id) && !(isFree && standaloneIds.has(id)),
          )
          const removedSlugs = new Set(
            existingProjects
              .filter((p) => removedIds.includes(p.id))
              .map((p) => p.slug)
              .filter((slug): slug is string => typeof slug === 'string' && slug.length > 0),
          )
          if (removedIds.length > 0) {
            await tx.projectPage.deleteMany({
              where: { profileId: own.id, id: { in: removedIds } },
            })
          }

          const usedSlugs = new Set<string>()
          const keptProjectIds = new Set<string>()
          const itemRows: Prisma.ProjectItemCreateManyInput[] = []
          // Cards and content pages are separate rows (P0-3). Content belongs
          // to the page, so items sent with a card that links to one are moved
          // to the linked page below instead of being stored on the card
          // (where the public detail route would never read them).
          const slugToRealId = new Map<string, string>()
          const contentPageIds = new Set<string>()
          const linkedCardTargets: { cardId: string; linkedSlug: string }[] = []
          const normalizeSlugKey = (value: string) =>
            value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

          for (const { proj, isTempId } of planned) {
            const existingContent = (proj.content as any) || {}
            const baseSlug = (
              proj.title
                ? proj.title.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-')
                : (proj.slug || `project-${Date.now()}`)
            ).replace(/^-|-$/g, '') || 'project'

            // Row identity decides whether the slug is a temporary client
            // value, not the slug text itself: a persisted page can legitimately
            // be named `new-project-page`. Trust the stored slug for existing
            // rows; derive it only for rows created in this save.
            let slug = proj.slug && !isTempId
              ? proj.slug.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
              : baseSlug

            let counter = 1
            while (usedSlugs.has(slug)) {
              slug = `${baseSlug}-${counter}`
              counter++
            }
            usedSlugs.add(slug)

            const requestedLinkType = proj.linkType || existingContent.linkType || 'none'
            const rawLinkedSlug = proj.linkedPageSlug || existingContent.linkedPageSlug || null
            // Normalize a legacy page id (or a /projects/slug value) to the
            // canonical slug before persisting. The public templates and both
            // Builder previews then resolve the same destination.
            const linkedTarget = requestedLinkType === 'page' && typeof rawLinkedSlug === 'string'
              ? existingProjects.find((p) => p.id === rawLinkedSlug || p.slug === rawLinkedSlug)
              : undefined
            const requestedLinkedSlug = linkedTarget?.slug || rawLinkedSlug
            const targetWasDeleted =
              typeof requestedLinkedSlug === 'string' && removedSlugs.has(requestedLinkedSlug)

            const projectData = {
              title: proj.title || 'Untitled',
              slug,
              description: proj.description || null,
              coverImage: sanitizeUrl(proj.coverImage) || null,
              tags: proj.tags || [],
              sortOrder: proj.sortOrder || 0,
              content: {
                ...existingContent,
                linkType: targetWasDeleted ? 'none' : requestedLinkType,
                linkedPageSlug: targetWasDeleted ? null : requestedLinkedSlug,
              } as Prisma.InputJsonValue,
              displayMode: proj.displayMode || 'grid',
              // Free users can only ever have project CARDS, never standalone pages.
              showInProjects: isFree ? true : proj.showInProjects !== false,
              showBackButton: proj.showBackButton !== false,
              backButtonLabel: proj.backButtonLabel || 'Back to Portfolio',
              externalLink: sanitizeUrl(proj.externalLink) || null,
              linkLabel: proj.linkLabel || null,
            }

            let realProjectId: string
            if (isTempId) {
              const created = await tx.projectPage.create({
                data: { profileId: own.id, ...projectData },
              })
              realProjectId = created.id
              projectsOut.push({ id: realProjectId, tempId: proj.id, slug, title: projectData.title })
            } else {
              const updated = await tx.projectPage.update({
                where: { id: proj.id },
                data: projectData,
              })
              realProjectId = updated.id
              projectsOut.push({ id: realProjectId, slug, title: projectData.title })
            }
            keptProjectIds.add(realProjectId)
            slugToRealId.set(slug, realProjectId)
            if (proj.showInProjects === false) contentPageIds.add(realProjectId)

            const rowLinkType = proj.linkType || existingContent.linkType
            const rowLinkedSlug = proj.linkedPageSlug || existingContent.linkedPageSlug
            if (
              proj.showInProjects !== false &&
              rowLinkType === 'page' &&
              typeof rowLinkedSlug === 'string' &&
              rowLinkedSlug.trim() !== ''
            ) {
              linkedCardTargets.push({ cardId: realProjectId, linkedSlug: rowLinkedSlug.trim() })
            }

            if (proj.items && proj.items.length > 0) {
              for (let idx = 0; idx < proj.items.length; idx++) {
                const item = proj.items[idx]
                const isPage = item.linkType === 'page' || item.type === 'page_link'
                const itemType =
                  isPage
                    ? 'page_link'
                    : (item.type && VALID_TYPES.includes(item.type) ? item.type : 'external_link')
                const rawUrl = item.externalUrl || item.url
                const sanitized = sanitizeUrl(rawUrl)
                const linkedPageSlug = isPage
                  ? (typeof item.linkedPageSlug === 'string' && item.linkedPageSlug.trim()
                      ? item.linkedPageSlug.trim()
                      : (typeof item.externalUrl === 'string' ? item.externalUrl.trim() : ''))
                  : ''
                const externalUrl = isPage
                  ? (linkedPageSlug || null)
                  : (sanitized && (/^https?:\/\//i.test(sanitized) || sanitized.startsWith('/')) ? sanitized : null)
                // Never persist a newly-submitted page link to a row deleted
                // in this same save.
                if (isPage && externalUrl && removedSlugs.has(externalUrl)) continue
                const textContent = (item.iconType && ['generic', 'pdf', 'sheet', 'doc', 'folder'].includes(item.iconType))
                  ? item.iconType
                  : (item.textContent || null)
                const imageUrl = sanitizeUrl(item.imageUrl) || null
                const workspaceItemId = item.workspaceItemId || null
                const title = item.title || item.linkLabel || item.label || null

                const hasTitle = title && String(title).trim() !== ''
                const hasExt = externalUrl && String(externalUrl).trim() !== ''
                const hasText = textContent && String(textContent).trim() !== ''
                const hasImg = imageUrl && String(imageUrl).trim() !== ''
                const hasWs = workspaceItemId && String(workspaceItemId).trim() !== ''
                // A title-only item is valid content (the editor creates items
                // titled "New Item" before anything else is filled in). Only
                // skip items that are completely empty so we never persist
                // orphan placeholders.
                const isEmpty = !hasTitle && !hasExt && !hasText && !hasImg && !hasWs
                if (isEmpty) continue

                itemRows.push({
                  projectId: realProjectId,
                  type: itemType,
                  workspaceItemId,
                  externalUrl,
                  textContent,
                  imageUrl,
                  title,
                  sortOrder: item.sortOrder !== undefined ? item.sortOrder : idx,
                })
              }
            }
          }

          for (const target of linkedCardTargets) {
            const targetPageId = slugToRealId.get(target.linkedSlug)
            if (!targetPageId) continue
            for (const row of itemRows) {
              if (
                row.projectId === target.cardId &&
                (!row.externalUrl || !/^https?:\/\//i.test(row.externalUrl))
              ) {
                row.projectId = targetPageId
              }
            }
          }

          // All surviving pages and cards: two queries for every item instead of
          // delete+create per project.
          if (keptProjectIds.size > 0) {
            await tx.projectItem.deleteMany({
              where: { projectId: { in: [...keptProjectIds] } },
            })
            if (itemRows.length > 0) {
              await tx.projectItem.createMany({ data: itemRows })
            }
          }
        }

        // ---- Profile + optimistic version bump (LAST) -------------------
        const profileData = {
          username,
          avatarUrl: data.avatarUrl,
          appearance: extras.appearance as Prisma.InputJsonValue,
          localized: extras.localized as Prisma.InputJsonValue,
          contactLinks: extras.contactLinks as Prisma.InputJsonValue,
        }

        let nextVersion: number
        if (data.expectedVersion !== undefined) {
          const bumped = await tx.userProfile.updateMany({
            where: { userId: user.id, version: data.expectedVersion },
            data: { ...profileData, version: { increment: 1 } },
          })
          if (bumped.count === 0) {
            const current = await tx.userProfile.findUnique({
              where: { userId: user.id },
              select: { version: true },
            })
            throw conflictError(current?.version)
          }
          const row = await tx.userProfile.findUnique({
            where: { userId: user.id },
            select: { version: true },
          })
          nextVersion = row?.version ?? data.expectedVersion + 1
        } else {
          const row = await tx.userProfile.update({
            where: { userId: user.id },
            data: profileData,
            select: { version: true },
          })
          nextVersion = row.version
        }

        return { sectionsOut, projectsOut, nextVersion }
      }, { maxWait: 10_000, timeout: 20_000 })

      savedSections = result.sectionsOut
      savedProjects = result.projectsOut
      version = result.nextVersion
    } catch (err: any) {
      if (err?.message === 'VERSION_CONFLICT') {
        return {
          success: false,
          conflict: true,
          currentVersion: err.currentVersion ?? own.version,
          error: 'Someone else saved changes. Reload to get the latest version.',
        }
      }
      // Unique-race on username between precheck and write (NOT a version
      // conflict — no modal, just an error toast).
      if (err?.code === 'P2002') {
        return { success: false, error: 'Username is already taken' }
      }
      throw err
    }

    // Revalidation runs after the response is sent: the client gets its
    // "saved" state without waiting for the builder/public route refresh.
    after(() => {
      try {
        revalidatePath('/profile/builder')
        if (username) revalidatePath(`/u/${username}`)
        if (own.username && own.username !== username) revalidatePath(`/u/${own.username}`)
        // Support-mode preview reads the same profile; keep it fresh after a save.
        revalidatePath(`/admin/users/${user.id}/preview`)
      } catch (err) {
        // Revalidation is best-effort; the save itself already committed.
        console.error('updatePortfolio revalidate error:', err)
      }
    })

    return { success: true, savedProjects, savedSections, version }
  } catch (error: any) {
    console.error('updatePortfolio error:', error)
    return { success: false, error: error.message || 'Failed to save portfolio' }
  }
}

/**
 * Delete a single home-page section. Used by the builder's custom section
 * actions. Ownership is enforced in the WHERE clause, so a foreign id
 * deletes nothing. Temporary client ids (`new-…`) never reach this action.
 */
export async function deleteSection(sectionId: string) {
  try {
    const user = await requireUserWithWorkspace()
    if (typeof sectionId !== 'string' || !sectionId || sectionId.startsWith('new-')) {
      return { success: false, error: 'Section not found' }
    }
    const result = await prisma.pageSection.deleteMany({
      where: { id: sectionId, page: { profile: { userId: user.id } } },
    })
    if (result.count === 0) {
      return { success: false, error: 'Section not found' }
    }
    revalidatePath('/profile/builder')
    const profile = await prisma.userProfile.findUnique({
      where: { userId: user.id },
      select: { username: true },
    })
    if (profile?.username) revalidatePath(`/u/${profile.username}`)
    return { success: true }
  } catch (error: any) {
    console.error('deleteSection error:', error)
    return { success: false, error: error.message || 'Failed to delete section' }
  }
}

export interface PublishCheck {
  ok: boolean
  missing: string[]
}

// Publish preconditions (plan Phase 5 §23). Subscription check
// (`canPublish`) joins in Sprint C; until then this validates content only.
export async function checkPublishable(): Promise<PublishCheck> {
  const user = await requireUserWithWorkspace()
  const profile = await prisma.userProfile.findUnique({
    where: { userId: user.id },
    include: {
      pages: { include: { sections: true } },
    },
  })
  const missing: string[] = []
  if (!profile) {
    return { ok: false, missing: ['profile'] }
  }
  if (!profile.username) missing.push('username')
  const name =
    ((profile.localized as any)?.displayName?.en as string) ||
    ((profile.localized as any)?.displayName?.ar as string) ||
    profile.displayName ||
    ''
  if (!name.trim()) missing.push('name')
  const home = profile.pages.find((p) => p.slug === 'home')
  const sections = home?.sections || []
  const visible = sections.filter((s: any) => {
    const settings = (s.settings as any) || {}
    return settings.isVisible !== false && (s as any).visible !== false
  })
  if (visible.length === 0) missing.push('visible-section')
  return { ok: missing.length === 0, missing }
}

export async function publishProfile() {
  try {
    const user = await requireUserWithWorkspace()
    const check = await checkPublishable()
    if (!check.ok) {
      return { success: false, error: `Cannot publish yet: missing ${check.missing.join(', ')}` }
    }

    // Publishing is free for everyone — no subscription gate.

    // Plan limits + global safety caps at publish (Phase 5 §18/§21).
    const { getEffectiveLimits } = await import('@/lib/subscriptions')
    const { getEntitlements } = await import('@/lib/entitlements')
    const ent = await getEntitlements(user.id)
    const profile = await prisma.userProfile.findUnique({
      where: { userId: user.id },
      select: {
        id: true,
        pages: { select: { sections: { select: { id: true } } } },
        projectPages: { select: { id: true, gallery: true, showInProjects: true } },
      },
    })
    if (!profile) {
      return { success: false, error: 'Profile not found' }
    }
    const sectionCount = profile.pages.reduce((n, p) => n + p.sections.length, 0)
    // Downgraded Free users keep their standalone pages in storage, but those
    // pages are not part of the Free portfolio. Exclude them from Free plan
    // counts so preserved paid content never blocks publishing allowed content.
    const countablePages = ent.isFree
      ? profile.projectPages.filter((p) => p.showInProjects !== false)
      : profile.projectPages
    const projectCount = countablePages.length
    const galleryCount = countablePages.reduce((n, p) => n + (p.gallery?.length || 0), 0)
    if (sectionCount > 30 || projectCount > 50 || galleryCount > 60) {
      return { success: false, error: 'Content exceeds safety caps (30 sections / 50 projects / 60 gallery items)' }
    }
    const limits = await getEffectiveLimits(user.id)
    if (projectCount > limits.maxProjects) {
      return { success: false, error: `Plan allows ${limits.maxProjects} projects` }
    }
    if (sectionCount > limits.maxSections) {
      return { success: false, error: `Plan allows ${limits.maxSections} sections` }
    }
    if (galleryCount > limits.maxGalleryItems) {
      return { success: false, error: `Plan allows ${limits.maxGalleryItems} gallery items` }
    }

    const updated = await prisma.userProfile.update({
      where: { userId: user.id },
      data: { status: 'PUBLISHED', version: { increment: 1 } },
      select: { version: true, username: true },
    })
    revalidatePath('/profile/builder')
    revalidatePath(`/u/${updated.username}`)
    return { success: true, version: updated.version }
  } catch (error: any) {
    console.error('publishProfile error:', error)
    return { success: false, error: error.message || 'Failed to publish' }
  }
}

export async function unpublishProfile() {
  try {
    const user = await requireUserWithWorkspace()
    const updated = await prisma.userProfile.update({
      where: { userId: user.id },
      data: { status: 'DRAFT', version: { increment: 1 } },
      select: { version: true, username: true },
    })
    revalidatePath('/profile/builder')
    revalidatePath(`/u/${updated.username}`)
    return { success: true, version: updated.version }
  } catch (error: any) {
    console.error('unpublishProfile error:', error)
    return { success: false, error: error.message || 'Failed to unpublish' }
  }
}

export async function createProjectPage(titleOrProfileId?: string, maybeTitle?: string) {
  try {
    const user = await requireUserWithWorkspace()
    const { getEntitlements, canCreateStandaloneProjectPage } = await import('@/lib/entitlements')
    const ent = await getEntitlements(user.id)
    if (!canCreateStandaloneProjectPage(ent)) {
      return { success: false, error: 'Standalone project pages require a paid subscription', code: 'SUBSCRIPTION_REQUIRED' }
    }
    const profile = await prisma.userProfile.findUnique({ where: { userId: user.id } })
    if (!profile) return { success: false, error: 'Profile not found' }

    let title = 'New Project Page'
    if (maybeTitle) {
      title = maybeTitle
    } else if (titleOrProfileId && titleOrProfileId !== profile.id && !titleOrProfileId.startsWith('cl') && !titleOrProfileId.includes('-')) {
      title = titleOrProfileId
    } else if (titleOrProfileId && titleOrProfileId !== profile.id) {
      title = titleOrProfileId
    }

    const baseTitle = title.trim() || 'New Project'
    let slug = baseTitle
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '')

    if (!slug) {
      slug = `project-${Math.random().toString(36).substring(2, 6)}`
    }

    const existing = await prisma.projectPage.findFirst({
      where: { profileId: profile.id, slug },
    })
    if (existing) {
      slug = `${slug}-${Math.random().toString(36).substring(2, 6)}`
    }

    const count = await prisma.projectPage.count({ where: { profileId: profile.id } })

    const projectPage = await prisma.projectPage.create({
      data: {
        profileId: profile.id,
        title: baseTitle,
        slug,
        sortOrder: count,
        displayMode: 'grid',
        // Created from the Pages tab: a content page, not a home-page card.
        showInProjects: false,
        showBackButton: true,
        backButtonLabel: 'Back to Portfolio',
      },
      include: {
        items: { orderBy: { sortOrder: 'asc' } },
      },
    })

    revalidatePath('/profile/builder')
    return {
      success: true,
      page: {
        id: projectPage.id,
        slug: projectPage.slug,
        title: projectPage.title,
        displayMode: projectPage.displayMode,
        showInProjects: projectPage.showInProjects,
        showBackButton: projectPage.showBackButton,
        backButtonLabel: projectPage.backButtonLabel,
      },
      projectPage,
      data: projectPage,
      id: projectPage.id,
      slug: projectPage.slug,
      title: projectPage.title,
    }
  } catch (error: any) {
    console.error('createProjectPage error:', error)
    return { success: false, error: error.message || 'Failed to create project page' }
  }
}

export async function updateProjectPage(id: string, data: any) {
  try {
    const user = await requireUserWithWorkspace()

    // Ownership check: only the caller's own project page is writable.
    const owned = await prisma.projectPage.findFirst({
      where: { id, profile: { userId: user.id } },
      select: { id: true, showInProjects: true },
    })
    if (!owned) {
      return { success: false, error: 'Project page not found' }
    }

    // Standalone project pages are Pro-only; project cards remain editable.
    const { getEntitlements, canManageStandaloneProjectPage } = await import('@/lib/entitlements')
    const ent = await getEntitlements(user.id)

    const requestedStandalone = data?.showInProjects === false
    if (
      !canManageStandaloneProjectPage(ent, owned.showInProjects) ||
      (ent.isFree && (owned.showInProjects === false || requestedStandalone))
    ) {
      return {
        success: false,
        error: 'Standalone project pages require a paid subscription',
        code: 'SUBSCRIPTION_REQUIRED',
      }
    }

    const ALLOWED_PROJECT_PAGE_FIELDS = new Set([
      'title',
      'slug',
      'description',
      'coverImage',
      'cover_image',
      'projectUrl',
      'project_url',
      'externalLink',
      'external_link',
      'linkLabel',
      'link_label',
      'tags',
      'gallery',
      'content',
      'sortOrder',
      'sort_order',
      'displayMode',
      'display_mode',
      'showInProjects',
      'show_in_projects',
      'showBackButton',
      'show_back_button',
      'backButtonLabel',
      'back_button_label',
      'isPublished',
      'is_published',
    ])

    const { items, ...pageDataRaw } = data ?? {}
    const pageData: Record<string, unknown> = {}
    for (const key of Object.keys(pageDataRaw ?? {})) {
      if (!ALLOWED_PROJECT_PAGE_FIELDS.has(key)) {
        return {
          success: false,
          error: `Invalid project-page field: ${key}`,
          code: 'INVALID_PROJECT_PAGE_FIELD',
        }
      }
      pageData[key] = pageDataRaw[key]
    }

    if (Object.keys(pageData).length > 0) {
      try {
        await prisma.projectPage.update({
          where: { id: owned.id },
          data: pageData as any,
        })
      } catch (err: any) {
        if (err?.code === 'P2002') {
          return { success: false, error: 'Slug is already in use' }
        }
        throw err
      }
    }

    // Handle items: delete all existing and re-insert
    if (items !== undefined) {
      await prisma.projectItem.deleteMany({ where: { projectId: owned.id } })
      if (items && items.length > 0) {
        await prisma.projectItem.createMany({
          data: items.map((item: any, index: number) => {
            const isPage = item.linkType === 'page'
            const rawUrl = item.externalUrl || item.url
            const sanitized = sanitizeUrl(rawUrl)
            const externalUrl = isPage
              ? (typeof item.linkedPageSlug === 'string' && item.linkedPageSlug.trim() ? item.linkedPageSlug.trim() : null)
              : (sanitized && (/^https?:\/\//i.test(sanitized) || sanitized.startsWith('/')) ? sanitized : null)
            const textContent = (item.iconType && ['generic', 'pdf', 'sheet', 'doc', 'folder'].includes(item.iconType))
              ? item.iconType
              : (item.textContent || null)
            return {
              projectId: owned.id,
              type: item.linkType === 'page' ? 'page_link' : item.type,
              workspaceItemId: item.workspaceItemId || null,
              externalUrl,
              textContent,
              imageUrl: sanitizeUrl(item.imageUrl) || null,
              title: item.linkLabel || item.title || item.label || null,
              sortOrder: item.sortOrder ?? index,
            }
          })
        })
      }
    }

    revalidatePath('/profile/builder')
    const pp = await prisma.projectPage.findUnique({ where: { id: owned.id }, include: { profile: true } })
    if (pp) {
      revalidatePath(`/u/${pp.profile.username}/projects/${pp.slug}`)
    }

    // Return the updated page with items
    const updatedPage = await prisma.projectPage.findUnique({
      where: { id: owned.id },
      include: { items: { orderBy: { sortOrder: 'asc' } } },
    })

    return { success: true, projectPage: updatedPage }
  } catch (error: any) {
    console.error('updateProjectPage error:', error)
    return { success: false, error: error.message || 'Failed to update project page' }
  }
}

function readPageLink(content: Prisma.JsonValue | null): { linkType?: string; linkedPageSlug?: string } {
  if (!content || typeof content !== 'object' || Array.isArray(content)) return {}
  const record = content as Record<string, unknown>
  return {
    linkType: typeof record.linkType === 'string' ? record.linkType : undefined,
    linkedPageSlug: typeof record.linkedPageSlug === 'string' ? record.linkedPageSlug : undefined,
  }
}

/**
 * One-time migration helper for data created before cards/pages were split.
 * Moves items stored on a card row to the content page it links to. Never
 * runs automatically — call it manually (admin trigger) after taking a backup.
 */
export async function migrateCardItemsToLinkedPage(): Promise<{
  success: boolean
  moved?: number
  cards?: number
  error?: string
}> {
  try {
    const user = await getCurrentUser()
    if (!user) return { success: false, error: 'Unauthorized' }
    if (user.isAdmin) throw new Error('Forbidden: admin accounts cannot use the builder')

    const profile = await prisma.userProfile.findUnique({
      where: { userId: user.id },
      select: {
        projectPages: {
          select: {
            id: true,
            slug: true,
            showInProjects: true,
            content: true,
            items: { select: { id: true } },
          },
        },
      },
    })
    if (!profile) return { success: false, error: 'Profile not found' }

    const pageBySlug = new Map(profile.projectPages.map((page) => [page.slug, page]))
    const moves: { fromId: string; toId: string; itemIds: string[] }[] = []

    for (const card of profile.projectPages) {
      if (card.showInProjects === false) continue
      const link = readPageLink(card.content)
      if (link.linkType !== 'page' || !link.linkedPageSlug) continue
      const target = pageBySlug.get(link.linkedPageSlug)
      if (!target || target.id === card.id || target.showInProjects !== false) continue
      if (card.items.length === 0) continue
      moves.push({ fromId: card.id, toId: target.id, itemIds: card.items.map((item) => item.id) })
    }

    if (moves.length > 0) {
      await prisma.$transaction(
        moves.map((move) =>
          prisma.projectItem.updateMany({
            where: { id: { in: move.itemIds } },
            data: { projectId: move.toId },
          }),
        ),
      )
    }

    return {
      success: true,
      moved: moves.reduce((total, move) => total + move.itemIds.length, 0),
      cards: moves.length,
    }
  } catch (error: any) {
    console.error('migrateCardItemsToLinkedPage error:', error)
    return { success: false, error: error.message || 'Failed to migrate card items' }
  }
}

export async function deleteProjectPage(id: string) {
  try {
    const user = await requireUserWithWorkspace()
    const target = await prisma.projectPage.findFirst({
      where: { id, profile: { userId: user.id } },
      select: { id: true, slug: true, profileId: true, showInProjects: true },
    })
    if (!target) {
      return { success: false, error: 'Project page not found' }
    }

    // Standalone project pages are Pro-only; project cards may be deleted by Free users.
    const { getEntitlements, canManageStandaloneProjectPage } = await import('@/lib/entitlements')
    const ent = await getEntitlements(user.id)
    if (!canManageStandaloneProjectPage(ent, target.showInProjects)) {
      return { success: false, error: 'Standalone project pages require a paid subscription', code: 'SUBSCRIPTION_REQUIRED' }
    }

    // Clear linkedPageSlug on any project cards referencing this page
    const cards = await prisma.projectPage.findMany({
      where: { profileId: target.profileId, showInProjects: true },
    })
    for (const card of cards) {
      const content = (card.content && typeof card.content === 'object' && !Array.isArray(card.content)
        ? card.content
        : {}) as Record<string, unknown>
      if (content.linkedPageSlug === target.slug || (card as any).linkedPageSlug === target.slug) {
        const nextContent = { ...content, linkType: 'none', linkedPageSlug: '' }
        await prisma.projectPage.update({
          where: { id: card.id },
          data: {
            content: nextContent as Prisma.InputJsonValue,
          },
        })
      }
    }

    await prisma.projectPage.delete({
      where: { id: target.id },
    })

    revalidatePath('/profile/builder')
    return { success: true }
  } catch (error: any) {
    console.error('deleteProjectPage error:', error)
    return { success: false, error: error.message || 'Failed to delete project page' }
  }
}

export async function getAdminWorkspaceContent() {
  const user = await requireUserWithWorkspace()

  // Get workspaces where user is owner or admin
  const ownedWorkspaces = await prisma.workspace.findMany({
    where: { ownerId: user.id },
    select: { id: true, name: true }
  })
  
  const memberWorkspaces = await prisma.workspaceMember.findMany({
    where: { userId: user.id, role: 'admin', acceptedAt: { not: null } },
    select: { workspaceId: true, workspace: { select: { name: true } } }
  })
  
  const workspaceIds = Array.from(new Set([
    ...ownedWorkspaces.map(w => w.id),
    ...memberWorkspaces.map(m => m.workspaceId)
  ]))
  
  const workspaceNames = new Map<string, string>()
  ownedWorkspaces.forEach(w => workspaceNames.set(w.id, w.name))
  memberWorkspaces.forEach(m => workspaceNames.set(m.workspaceId, m.workspace.name))

  // Fetch content from these workspaces
  const [strategies, contentPlans, posts, media] = await Promise.all([
    prisma.strategy.findMany({
      where: { workspaceId: { in: workspaceIds }, archivedAt: null },
      select: { id: true, title: true, workspaceId: true, updatedAt: true }
    }),
    prisma.planningDocument.findMany({
      where: { workspaceId: { in: workspaceIds }, deletedAt: null },
      select: { id: true, name: true, workspaceId: true, updatedAt: true }
    }),
    prisma.content.findMany({
      where: { workspaceId: { in: workspaceIds }, deletedAt: null },
      select: { id: true, title: true, workspaceId: true, platform: true, updatedAt: true }
    }),
    prisma.media.findMany({
      where: { workspaceId: { in: workspaceIds }, deletedAt: null },
      select: { id: true, filename: true, url: true, workspaceId: true, mimeType: true, createdAt: true }
    })
  ])

  return {
    workspaces: Array.from(workspaceNames.entries()).map(([id, name]) => ({ id, name })),
    strategies,
    contentPlans,
    posts,
    media
  }
}

export interface PortfolioAnalyticsDay {
  date: string
  views: number
}

export interface PortfolioAnalyticsProject {
  id: string
  title: string
  slug: string
  coverImage: string | null
  views: number
}

export interface PortfolioAnalyticsCountry {
  country: string
  views: number
}

export interface PortfolioAnalytics {
  username?: string
  totalAllTime: number
  total7d: number
  total30d: number
  prev7d: number
  prev30d: number
  projectViews: number
  projectViews30d: number
  projectViewsPrev30d: number
  whatsappClicks: number
  whatsapp30d: number
  whatsappPrev30d: number
  daily: PortfolioAnalyticsDay[]
  projects: PortfolioAnalyticsProject[]
  topCountries: PortfolioAnalyticsCountry[]
}

// Read-only portfolio analytics for the current user's own profile.
// All counts are anonymous aggregates from PortfolioViewEvent rows.
export async function getPortfolioAnalytics(): Promise<PortfolioAnalytics> {
  // Analytics is read-only and does not need a workspace bootstrap. Using the
  // authenticated user directly avoids the extra workspace lookup/write that
  // made opening the page unnecessarily slow.
  const user = await getCurrentUser()
  if (!user) throw new Error('Unauthorized')
  if (user.isAdmin) throw new Error('Forbidden: admin accounts cannot use the builder')

  const profile = await prisma.userProfile.findUnique({
    where: { userId: user.id },
    select: {
      id: true,
      username: true,
      projectPages: { select: { id: true, title: true, slug: true, coverImage: true } },
    },
  })
  if (!profile) {
    return {
      username: undefined,
      totalAllTime: 0, total7d: 0, total30d: 0,
      prev7d: 0, prev30d: 0,
      projectViews: 0, projectViews30d: 0, projectViewsPrev30d: 0,
      whatsappClicks: 0, whatsapp30d: 0, whatsappPrev30d: 0,
      daily: [], projects: [], topCountries: [],
    }
  }

  const now = new Date()
  const day = 24 * 60 * 60 * 1000
  const since7 = new Date(now.getTime() - 7 * day)
  const since14 = new Date(now.getTime() - 14 * day)
  const since30 = new Date(now.getTime() - 30 * day)
  const since60 = new Date(now.getTime() - 60 * day)

  type TypeCount = { eventType: string; _count: { _all: number } }
  const countAll = (rows: TypeCount[], type?: string) =>
    rows.filter((r) => !type || r.eventType === type).reduce((n, r) => n + r._count._all, 0)

  // Aggregate in the database instead of loading every 30-day event row.
  // Daily trend still needs timestamps, but only for page/project views and
  // only the createdAt column; totals/projects/countries use grouped counts.
  const [
    byTypeAllTime,
    byType30d,
    byType60d,
    total7d,
    prev7d,
    prev30d,
    dailyEvents,
    projectGroups,
    countryGroups,
  ] = await Promise.all([
    prisma.portfolioViewEvent.groupBy({
      by: ['eventType'],
      where: { profileId: profile.id },
      _count: { _all: true },
    }),
    prisma.portfolioViewEvent.groupBy({
      by: ['eventType'],
      where: { profileId: profile.id, createdAt: { gte: since30 } },
      _count: { _all: true },
    }),
    prisma.portfolioViewEvent.groupBy({
      by: ['eventType'],
      where: { profileId: profile.id, createdAt: { gte: since60, lt: since30 } },
      _count: { _all: true },
    }),
    prisma.portfolioViewEvent.count({
      where: { profileId: profile.id, createdAt: { gte: since7 } },
    }),
    prisma.portfolioViewEvent.count({
      where: { profileId: profile.id, createdAt: { gte: since14, lt: since7 } },
    }),
    prisma.portfolioViewEvent.count({
      where: { profileId: profile.id, createdAt: { gte: since60, lt: since30 } },
    }),
    prisma.portfolioViewEvent.findMany({
      where: {
        profileId: profile.id,
        createdAt: { gte: since30 },
        eventType: { in: ['page_view', 'project_view'] },
      },
      select: { createdAt: true },
    }),
    prisma.portfolioViewEvent.groupBy({
      by: ['projectPageId'],
      where: { profileId: profile.id, eventType: 'project_view', createdAt: { gte: since30 } },
      _count: { _all: true },
    }),
    prisma.portfolioViewEvent.groupBy({
      by: ['country'],
      where: { profileId: profile.id, createdAt: { gte: since30 } },
      _count: { _all: true },
    }),
  ])

  const totalAllTime = countAll(byTypeAllTime)
  const projectViews = countAll(byTypeAllTime, 'project_view')
  const whatsappClicks = countAll(byTypeAllTime, 'whatsapp_click')

  const total30d = countAll(byType30d)
  const projectViews30d = countAll(byType30d, 'project_view')
  const whatsapp30d = countAll(byType30d, 'whatsapp_click')

  const projectViewsPrev30d = countAll(byType60d, 'project_view')
  const whatsappPrev30d = countAll(byType60d, 'whatsapp_click')

  // Daily series (last 30 days, page_view + project_view only)
  const buckets = new Map<string, number>()
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now.getTime() - i * day)
    buckets.set(d.toISOString().slice(0, 10), 0)
  }
  const projectCounts = new Map<string, number>()
  const countryCounts = new Map<string, number>()
  for (const e of dailyEvents) {
    const key = e.createdAt.toISOString().slice(0, 10)
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) || 0) + 1)
  }
  for (const row of projectGroups) {
    if (row.projectPageId) projectCounts.set(row.projectPageId, row._count._all)
  }
  for (const row of countryGroups) {
    const country = String(row.country || 'unknown').toUpperCase()
    countryCounts.set(country, (countryCounts.get(country) || 0) + row._count._all)
  }

  // Full project list (LEFT-JOIN equivalent): every project for this
  // profile merged with its view count, zeros included, most-viewed first.
  const projects: PortfolioAnalyticsProject[] = profile.projectPages
    .map((p) => ({
      id: p.id,
      title: p.title || 'Untitled project',
      slug: p.slug,
      coverImage: p.coverImage,
      views: projectCounts.get(p.id) || 0,
    }))
    .sort((a, b) => b.views - a.views)

  const topCountries: PortfolioAnalyticsCountry[] = [...countryCounts.entries()]
    .map(([country, views]) => ({ country, views }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 80)

  return {
    username: profile.username,
    totalAllTime,
    total7d,
    total30d,
    prev7d,
    prev30d,
    projectViews,
    projectViews30d,
    projectViewsPrev30d,
    whatsappClicks,
    whatsapp30d,
    whatsappPrev30d,
    daily: [...buckets.entries()].map(([date, views]) => ({ date, views })),
    projects,
    topCountries,
  }
}
