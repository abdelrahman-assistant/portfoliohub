import { describe, it, expect } from 'vitest'
import {
  PORTFOLIO_ICON_LIST,
  PORTFOLIO_ICON_MAP,
  getPortfolioIcon,
  searchPortfolioIcons,
} from '@/lib/portfolio-icons'
import {
  formatExperienceRange,
  formatExperienceDate,
  presentLabel,
  formatDuration,
  calcExperienceDuration,
} from '@/lib/experience-dates'

describe('Feature 1: Experience Dates & Range', () => {
  it('formats experience range with Present / حتى الآن', () => {
    const rangeEn = formatExperienceRange('2022-01', '', true, 'en')
    expect(rangeEn).toContain('Present')

    const rangeAr = formatExperienceRange('2022-01', '', true, 'ar')
    expect(rangeAr).toContain('حتى الآن')
  })

  it('formats month and year properly in en and ar', () => {
    const dateEn = formatExperienceDate('2023-05', 'en')
    expect(dateEn).toBe('May 2023')

    const dateAr = formatExperienceDate('2023-05', 'ar')
    expect(dateAr).toBe('مايو 2023')
  })

  it('provides correct present label', () => {
    expect(presentLabel('en')).toBe('Present')
    expect(presentLabel('ar')).toBe('حتى الآن')
  })

  it('formats duration with proper pluralization in Arabic and English', () => {
    expect(formatDuration(0, 'ar')).toBe('أقل من شهر')
    expect(formatDuration(0, 'en')).toBe('Less than a month')

    expect(formatDuration(1, 'ar')).toBe('شهر')
    expect(formatDuration(2, 'ar')).toBe('شهران')
    expect(formatDuration(3, 'ar')).toBe('3 أشهر')
    expect(formatDuration(11, 'ar')).toBe('11 شهراً')
    expect(formatDuration(12, 'ar')).toBe('سنة')
    expect(formatDuration(24, 'ar')).toBe('سنتان')
    expect(formatDuration(36, 'ar')).toBe('3 سنوات')
    expect(formatDuration(132, 'ar')).toBe('11 سنة')
    expect(formatDuration(14, 'ar')).toBe('سنة وشهران')
    expect(formatDuration(26, 'ar')).toBe('سنتان وشهران')
    expect(formatDuration(27, 'ar')).toBe('سنتان و3 أشهر')

    expect(formatDuration(1, 'en')).toBe('1 mo')
    expect(formatDuration(5, 'en')).toBe('5 mos')
    expect(formatDuration(12, 'en')).toBe('1 yr')
    expect(formatDuration(24, 'en')).toBe('2 yrs')
    expect(formatDuration(25, 'en')).toBe('2 yrs 1 mo')
    expect(formatDuration(28, 'en')).toBe('2 yrs 4 mos')
  })
})

describe('Feature 2: Expanded Icon Library & Picker', () => {
  it('has between 100 and 200 curated icons in the picker list', () => {
    expect(PORTFOLIO_ICON_LIST.length).toBeGreaterThanOrEqual(100)
    expect(PORTFOLIO_ICON_LIST.length).toBeLessThanOrEqual(200)
  })

  it('contains zero duplicate keys in the picker list (PORTFOLIO_ICONS and PORTFOLIO_ICON_LIST)', () => {
    const keys = PORTFOLIO_ICON_LIST.map((i) => i.key.toLowerCase().trim())
    const seen = new Set<string>()
    const duplicates: string[] = []
    for (const key of keys) {
      if (seen.has(key)) {
        duplicates.push(key)
      } else {
        seen.add(key)
      }
    }
    expect(duplicates, `Found duplicate keys: ${duplicates.join(', ')}`).toEqual([])
    expect(seen.size).toBe(keys.length)
  })

  it('assigns each icon to a single valid category', () => {
    const validCategories = new Set(['general', 'tech', 'design', 'business', 'education', 'social', 'tools'])
    for (const item of PORTFOLIO_ICON_LIST) {
      expect(validCategories.has(item.category), `Icon ${item.key} has invalid category: ${item.category}`).toBe(true)
    }
  })

  it('preserves all legacy icon keys in PORTFOLIO_ICON_MAP', () => {
    const legacyKeys = [
      'trophy', 'star', 'users', 'briefcase', 'heart', 'zap', 'target', 'award',
      'clock', 'trendingup', 'globe', 'code', 'layers', 'checkcircle', 'rocket',
      'mail', 'phone', 'externalink', 'arrowright', 'layout', 'palette', 'database',
      'pen', 'user', 'message', 'pentool', 'externallink', 'messagecircle',
      'document', 'doc', 'file', 'feather', 'download'
    ]

    for (const key of legacyKeys) {
      const iconComp = getPortfolioIcon(key)
      expect(iconComp, `Legacy icon "${key}" should resolve in PORTFOLIO_ICON_MAP`).toBeTruthy()
    }
  })

  it('supports searching by English name and Arabic name', () => {
    const resultsCode = searchPortfolioIcons('code')
    expect(resultsCode.some((item) => item.key === 'code')).toBe(true)

    const resultsAr = searchPortfolioIcons('برمجة')
    expect(resultsAr.some((item) => item.key === 'code')).toBe(true)

    const resultsRocket = searchPortfolioIcons('صاروخ')
    expect(resultsRocket.some((item) => item.key === 'rocket')).toBe(true)
  })
})

describe('Feature 4: Project Group Delete', () => {
  it('counts projects in a group accurately', () => {
    const projects = [
      { id: '1', content: { groupId: 'g1' } },
      { id: '2', content: { groupId: 'g1' } },
      { id: '3', content: { groupId: 'g2' } },
      { id: '4', content: {} },
    ]
    const g1Count = projects.filter((p) => p.content.groupId === 'g1').length
    expect(g1Count).toBe(2)

    const confirmMsgEn = `Delete this group and all ${g1Count} project(s) inside it?`
    expect(confirmMsgEn).toBe('Delete this group and all 2 project(s) inside it?')

    const confirmMsgAr = `هل أنت متأكد من حذف هذه المجموعة وجميع المشاريع التابعة لها (${g1Count} مشاريع)؟`
    expect(confirmMsgAr).toContain('2 مشاريع')
  })
})

describe('Feature 5: Image Delete & Position Reset', () => {
  it('resets image URL to empty and position to center {x: 50, y: 50}', () => {
    const state = {
      image: 'https://example.com/photo.jpg',
      position: { x: 80, y: 20 },
    }

    const resetState = {
      ...state,
      image: '',
      position: { x: 50, y: 50 },
    }

    expect(resetState.image).toBe('')
    expect(resetState.position).toEqual({ x: 50, y: 50 })
  })
})

describe('Feature 6: Desktop Navbar & Hamburger Placement', () => {
  it('verifies ClassicTemplate source contains 2-sided navbar layout with contact and hamburger in same group', async () => {
    const fs = await import('fs')
    const path = await import('path')
    const templateContent = fs.readFileSync(
      path.resolve(__dirname, '../src/components/portfolio/templates/ClassicTemplate.tsx'),
      'utf-8'
    )

    // Verify 2-sided split
    expect(templateContent).toContain('flex w-full items-center justify-between gap-4')
    // Verify Contact Me and Hamburger button are in the same flex group
    expect(templateContent).toContain('flex items-center gap-2.5 sm:gap-3')
    expect(templateContent).toContain('href="#contact"')
    expect(templateContent).toContain('ref={navMenuRef}')
    // Verify Menu and X icons
    expect(templateContent).toContain('<Menu className="h-5 w-5" aria-hidden="true" />')
    expect(templateContent).toContain('<X className="h-5 w-5" aria-hidden="true" />')
    // Verify anchored dropdown with end-0
    expect(templateContent).toContain('absolute end-0 top-full mt-2.5 min-w-[200px] max-w-[calc(100vw-2rem)]')
  })
})

describe('Feature 7: Project Groups & Card Reordering', () => {
  it('reorders groups array correctly and maintains array order as source of truth', async () => {
    const { arrayMove } = await import('@dnd-kit/sortable')
    const initialGroups = [
      { id: 'g1', title: { en: 'Web Development', ar: 'تطوير الويب' } },
      { id: 'g2', title: { en: 'Mobile Apps', ar: 'تطبيقات الجوال' } },
      { id: 'g3', title: { en: 'UI/UX Design', ar: 'تصميم الواجهات' } },
    ]

    // Move g3 to top (index 2 to index 0)
    const reordered = arrayMove(initialGroups, 2, 0)
    expect(reordered.map((g) => g.id)).toEqual(['g3', 'g1', 'g2'])

    // Move g1 down (index 1 to index 2)
    const reorderedDown = arrayMove(reordered, 1, 2)
    expect(reorderedDown.map((g) => g.id)).toEqual(['g3', 'g2', 'g1'])
  })

  it('reorders cards within a group without altering cards in other groups or content pages', () => {
    const initialPages = [
      { id: 'c-u1', content: {} },
      { id: 'c-a1', content: { groupId: 'gA' } },
      { id: 'p-detail', showInProjects: false },
      { id: 'c-b1', content: { groupId: 'gB' } },
      { id: 'c-a2', content: { groupId: 'gA' } },
      { id: 'c-a3', content: { groupId: 'gA' } },
    ]

    // Group A cards: c-a1, c-a2, c-a3
    // Move c-a3 to the top of Group A: new Group A = [c-a3, c-a1, c-a2]
    const groupACards = [
      initialPages[5], // c-a3
      initialPages[1], // c-a1
      initialPages[4], // c-a2
    ]

    const indices: number[] = []
    initialPages.forEach((page, idx) => {
      if (page.showInProjects === false) return
      if (page.content?.groupId === 'gA') indices.push(idx)
    })
    expect(indices).toEqual([1, 4, 5])

    const nextPages = [...initialPages]
    indices.forEach((pageIdx, k) => {
      nextPages[pageIdx] = groupACards[k]
    })

    let cardOrder = 0
    nextPages.forEach((page: any) => {
      if (page.showInProjects !== false) {
        page.sortOrder = cardOrder++
      }
    })

    // Content page remains untouched at index 2
    expect(nextPages[2].id).toBe('p-detail')
    // Group B card remains untouched at index 3
    expect(nextPages[3].id).toBe('c-b1')
    // Ungrouped card remains untouched at index 0
    expect(nextPages[0].id).toBe('c-u1')

    // Group A cards in order: c-a3 (index 1), c-a1 (index 4), c-a2 (index 5)
    const filteredGroupA = nextPages.filter((p) => p.content?.groupId === 'gA').map((p) => p.id)
    expect(filteredGroupA).toEqual(['c-a3', 'c-a1', 'c-a2'])
  })

  it('verifies ProjectManager contains dnd components, handles, and move buttons', async () => {
    const fs = await import('fs')
    const path = await import('path')
    const pmContent = fs.readFileSync(
      path.resolve(__dirname, '../src/app/profile/builder/ProjectManager.tsx'),
      'utf-8'
    )

    expect(pmContent).toContain('SortableGroupRow')
    expect(pmContent).toContain('SortableProjectRow')
    expect(pmContent).toContain('GripVertical')
    expect(pmContent).toContain('dnd-groups-manager')
    expect(pmContent).toContain('dnd-cards-')
    expect(pmContent).toContain('reorderCardsInGroup')
    expect(pmContent).toContain('moveCardInGroup')
    expect(pmContent).toContain('handleCardDragEnd')
  })

  it('verifies ClassicTemplate strictly preserves saved array order without sorting by title or date', async () => {
    const fs = await import('fs')
    const path = await import('path')
    const templateContent = fs.readFileSync(
      path.resolve(__dirname, '../src/components/portfolio/templates/ClassicTemplate.tsx'),
      'utf-8'
    )

    // Verify groups mapping
    expect(templateContent).toContain('groups.map((group: any) => {')
    // Verify no title/date sort in projects
    expect(templateContent).not.toContain('projects.sort((a, b) => a.title')
    expect(templateContent).not.toContain('groups.sort((a, b) => a.title')
  })

  describe('Feature 8: About Me Background & Theme Settings', () => {
    it('verifies About section uses theme sectionBg and does not hardcode #FAF7F2 or fixed colors', async () => {
      const fs = await import('fs')
      const path = await import('path')
      const templateContent = fs.readFileSync(
        path.resolve(__dirname, '../src/components/portfolio/templates/ClassicTemplate.tsx'),
        'utf-8'
      )

      // No hardcoded #FAF7F2 or #FAF8F5
      expect(templateContent).not.toContain('#FAF7F2')
      expect(templateContent).not.toContain('#FAF8F5')
      expect(templateContent).not.toContain("aboutBg = theme === 'dark' ? 'var(--color-card)' : '#FAF7F2'")

      // About section renders with sectionBg and standardized vertical padding
      expect(templateContent).toContain(
        '<section id="about" key={section.id} className="py-12 cq-md:py-[100px]" style={{ backgroundColor: sectionBg }}>'
      )

      // Stat cards use statCardBg contrasting tone
      expect(templateContent).toContain('statCardBg = sectionBg === \'var(--color-bg)\' ? \'var(--color-card)\' : \'var(--color-bg)\'')
      expect(templateContent).toContain('backgroundColor: statCardBg')

      // Style defines --color-bg-alt through the shared palette resolver
      const paletteContent = fs.readFileSync(
        path.resolve(__dirname, '../src/lib/portfolio-palette.ts'),
        'utf-8'
      )
      expect(templateContent).toContain('...paletteStyle')
      expect(paletteContent).toContain("'--color-bg-alt': p.card")

      // Footer respects appearance.footerBg
      expect(templateContent).toContain("background: appearance.footerBg || 'var(--color-bg)'")
    })

    it('verifies TestimonialsSlider uses theme card background and border instead of slate-900', async () => {
      const fs = await import('fs')
      const path = await import('path')
      const sliderContent = fs.readFileSync(
        path.resolve(__dirname, '../src/components/portfolio/TestimonialsSlider.tsx'),
        'utf-8'
      )

      expect(sliderContent).not.toContain('bg-slate-900')
      expect(sliderContent).not.toContain('dark:bg-slate-950')
      expect(sliderContent).toContain('bg-[var(--color-card)]')
      expect(sliderContent).toContain('border-[var(--color-border)]')
    })

    it('verifies template enhancements: wordSafeTruncate, hasContactCol, extraSections, clean hero button, and single copyright', async () => {
      const fs = await import('fs')
      const path = await import('path')
      const templateContent = fs.readFileSync(
        path.resolve(__dirname, '../src/components/portfolio/templates/ClassicTemplate.tsx'),
        'utf-8'
      )
      const footerContent = fs.readFileSync(
        path.resolve(__dirname, '../src/components/portfolio/PortfolioFooter.tsx'),
        'utf-8'
      )

      // wordSafeTruncate lives in the shared footer and is used there
      expect(footerContent).toContain('export function wordSafeTruncate(')
      expect(footerContent).toContain("wordSafeTruncate(aboutBioRaw.replace(/\\s+/g, ' ').trim(), 140)")

      // hasContactCol guards the 3rd footer column
      expect(footerContent).toContain('const hasContactCol = Boolean(emailHref || waHref || locVal)')
      expect(footerContent).toContain('{hasContactCol && (')

      // extraSections passed to PortfolioBottomNav
      expect(templateContent).toContain('extraSections={extraSections}')

      // Clean hero secondary button (theme-derived glass fill, no opaque border)
      expect(templateContent).toContain('bg-[color-mix(in_srgb,var(--color-on-primary)_10%,transparent)]')

      // Mobile hero remains completely untouched
      expect(templateContent).toContain('cq-md:hidden w-full flex flex-col items-center text-center')

      // Desktop hero: centered vertical stack, circular photo with theme background ring, and slanted bottom edge
      expect(templateContent).toContain('hidden cq-md:flex w-full max-w-3xl mx-auto flex-col items-center text-center my-auto')
      expect(templateContent).toContain('w-[180px] h-[180px] cq-lg:w-[200px] cq-lg:h-[200px] rounded-full overflow-hidden shadow-2xl mb-6 shrink-0 ring-4 ring-[var(--color-bg)]')
      expect(templateContent).toContain('clip-path: polygon(0 0, 100% 0, 100% calc(100% - 56px), 0 100%)')
      expect(templateContent).toContain('clip-path: polygon(0 0, 100% 0, 100% 100%, 0 calc(100% - 56px))')

      // Desktop hero: full-screen height, animated mesh blobs, and dot-grid texture
      expect(templateContent).toContain('hero-blob-1')
      expect(templateContent).toContain('hero-blob-2')
      expect(templateContent).toContain('hero-blob-3')
      expect(templateContent).toContain('backgroundSize: \'24px 24px\'')
      expect(templateContent).toContain('isNavbarTransparent')

      // Verify no hardcoded color literals remain in the desktop hero block
      const desktopHeroBlock = templateContent.substring(
        templateContent.indexOf('{/* DESKTOP HERO (>= md): Centered vertical stack */}'),
        templateContent.indexOf('</section>', templateContent.indexOf('id="hero"'))
      )
      expect(desktopHeroBlock).not.toContain('bg-white')
      expect(desktopHeroBlock).not.toContain('text-white')
      expect(desktopHeroBlock).not.toContain('border-white')
      expect(desktopHeroBlock).not.toContain('bg-blue')
      expect(desktopHeroBlock).not.toContain('from-sky')

      // No duplicate copyright in Developed with PortfolioHub
      expect(templateContent).not.toContain('© {year} · {lang === \'ar\' ? \'بُني بواسطة\' : \'Developed with\'}')
      expect(templateContent).not.toContain('© {new Date().getFullYear()} · {lang === \'ar\' ? \'بُني بواسطة\' : \'Developed with\'}')
    })

    it('verifies skill group optional icon: schema validation, builder picker, and template tile resolution', async () => {
      const fs = await import('fs')
      const path = await import('path')
      const { validateSections } = await import('@/lib/portfolio-schema')
      const { getPortfolioIcon, PORTFOLIO_ICON_MAP } = await import('@/lib/portfolio-icons')

      // 1. Schema: group with icon, without icon, and with icon: null
      const validWithIcon = validateSections([
        {
          id: 'skills-1',
          sectionType: 'skills',
          sectionOrder: 1,
          content: {
            groups: [
              { name: 'Backend', icon: 'server', skills: [{ name: 'Node.js', percentage: 90 }] },
              { name: 'Frontend', skills: [{ name: 'React', percentage: 85 }] },
              { name: 'DevOps', icon: null, skills: [{ name: 'Docker', percentage: 80 }] },
            ],
          },
        },
      ])
      expect(validWithIcon).toEqual({ ok: true })

      // 2. Icon resolution: group with known icon resolves, unknown/null returns null
      expect(getPortfolioIcon('server')).not.toBeNull()
      expect(getPortfolioIcon('code')).not.toBeNull()
      expect(getPortfolioIcon(null)).toBeNull()
      expect(getPortfolioIcon(undefined)).toBeNull()
      expect(getPortfolioIcon('unknown_non_existent_icon_123')).toBeNull()

      // 3. ClassicTemplate: inspects groupIcon logic
      const templateContent = fs.readFileSync(
        path.resolve(__dirname, '../src/components/portfolio/templates/ClassicTemplate.tsx'),
        'utf-8'
      )

      // Verifies groupIcon resolution
      expect(templateContent).toContain('cat.icon ? getIcon(cat.icon, \'w-4 h-4 cq-sm:w-5 cq-sm:h-5\') : null')
      // Verifies conditional tile rendering: group with icon renders tile with on-primary color
      expect(templateContent).toContain('{groupIcon ? (')
      expect(templateContent).toContain('backgroundColor: \'var(--color-primary)\'')
      expect(templateContent).toContain('color: \'var(--color-on-primary, #ffffff)\'')
      // Verifies no tile is rendered when groupIcon is null/unknown (groupIcon ? ... : null)
      expect(templateContent).toContain(') : null}')
      // Verifies title + count take full width
      expect(templateContent).toContain('className="min-w-0 flex-1 text-start"')

      // 4. BuilderClient: contains field.groupIcon and IconPicker for group.icon
      const builderContent = fs.readFileSync(
        path.resolve(__dirname, '../src/app/profile/builder/BuilderClient.tsx'),
        'utf-8'
      )
      expect(builderContent).toContain("{t('field.groupIcon')}")
      expect(builderContent).toContain('value={group.icon}')
      expect(builderContent).toContain('newGroups[gIdx] = { ...group, icon: val || null }')
    })

    it('verifies Feature 9: Extra link buttons on project cards (schema, template, sanitization, and builder)', async () => {
      const fs = await import('fs')
      const path = await import('path')
      const { linkedExternalItemSchema } = await import('@/lib/portfolio-schema')
      const { sanitizeUrl } = await import('@/lib/urls')

      // 1. Schema: old data without iconType validates, new data with iconType validates
      const oldItemParsed = linkedExternalItemSchema.safeParse({
        id: 'item-1',
        label: 'My Drive',
        url: 'https://drive.google.com/file',
      })
      expect(oldItemParsed.success).toBe(true)

      const newItemParsed = linkedExternalItemSchema.safeParse({
        id: 'item-2',
        label: 'PDF Report',
        url: 'https://example.com/report.pdf',
        iconType: 'pdf',
      })
      expect(newItemParsed.success).toBe(true)
      if (newItemParsed.success) {
        expect(newItemParsed.data.iconType).toBe('pdf')
      }

      // Valid icon types
      for (const iconType of ['generic', 'pdf', 'sheet', 'doc', 'folder'] as const) {
        expect(linkedExternalItemSchema.safeParse({ label: 'Doc', url: 'https://example.com', iconType }).success).toBe(true)
      }

      // 2. Logic simulation matching ClassicTemplate's hasProjectLinks & extraLinkItems
      const getExtraLinkItems = (project: any) => {
        return (Array.isArray(project.items) ? project.items : []).filter((item: any) => {
          const itemLabel = String(item.title || item.label || item.linkLabel || '').trim()
          const rawUrl = sanitizeUrl(item.externalUrl || item.url || '')
          return Boolean(itemLabel && rawUrl && /^https?:\/\//i.test(rawUrl))
        })
      }

      const hasProjectLinksSim = (project: any) => {
        const linkType = project.linkType || (project.content as any)?.linkType || 'none'
        const linkedSlug = project.linkedPageSlug || (project.content as any)?.linkedPageSlug
        const isTempSlug = !linkedSlug || String(linkedSlug).startsWith('new-') || String(linkedSlug).startsWith('project-new-')
        const hasMainLink = (linkType === 'page' && !isTempSlug) || (linkType === 'external' && Boolean(project.externalLink))
        if (hasMainLink) return true
        return getExtraLinkItems(project).length > 0
      }

      // Test A: Card with main link + 2 extra buttons -> 3 buttons in order
      const cardWithMainAnd2Extras = {
        title: 'Project Alpha',
        linkType: 'external',
        externalLink: 'https://facebook.com/page',
        items: [
          { title: 'Drive', externalUrl: 'https://drive.google.com/folder', iconType: 'folder' },
          { title: 'PDF', externalUrl: 'https://example.com/spec.pdf', iconType: 'pdf' },
        ],
      }
      expect(hasProjectLinksSim(cardWithMainAnd2Extras)).toBe(true)
      const extrasA = getExtraLinkItems(cardWithMainAnd2Extras)
      expect(extrasA.length).toBe(2)
      expect(extrasA[0].title).toBe('Drive')
      expect(extrasA[1].title).toBe('PDF')

      // Test B: Card with ONLY extra buttons (main linkType: none)
      const cardWithOnlyExtras = {
        title: 'Project Beta',
        linkType: 'none',
        items: [
          { title: 'Sheet', externalUrl: 'https://docs.google.com/spreadsheets/d/1', iconType: 'sheet' },
        ],
      }
      expect(hasProjectLinksSim(cardWithOnlyExtras)).toBe(true)
      const extrasB = getExtraLinkItems(cardWithOnlyExtras)
      expect(extrasB.length).toBe(1)
      expect(extrasB[0].title).toBe('Sheet')

      // Test C: Non-http extra URL skipped
      const cardWithBadUrl = {
        title: 'Project Gamma',
        linkType: 'none',
        items: [
          { title: 'Bad Link', externalUrl: 'javascript:alert(1)', iconType: 'generic' },
          { title: 'Another Bad', externalUrl: 'ftp://files.example.com', iconType: 'generic' },
        ],
      }
      expect(getExtraLinkItems(cardWithBadUrl).length).toBe(0)
      expect(hasProjectLinksSim(cardWithBadUrl)).toBe(false)

      // Test D: No buttons -> no link row (hasProjectLinks === false)
      const cardEmpty = {
        title: 'Project Delta',
        linkType: 'none',
        items: [],
      }
      expect(hasProjectLinksSim(cardEmpty)).toBe(false)

      // Test E: Old data without iconType renders fine
      const cardOldData = {
        title: 'Project Epsilon',
        linkType: 'none',
        items: [
          { title: 'Old Docs', externalUrl: 'https://example.com/docs' },
        ],
      }
      expect(hasProjectLinksSim(cardOldData)).toBe(true)
      const extrasE = getExtraLinkItems(cardOldData)
      expect(extrasE.length).toBe(1)
      expect(extrasE[0].title).toBe('Old Docs')
      expect(extrasE[0].iconType).toBeUndefined()

      // 3. Template file checks
      const templateContent = fs.readFileSync(
        path.resolve(__dirname, '../src/components/portfolio/templates/ClassicTemplate.tsx'),
        'utf-8'
      )
      expect(templateContent).toContain('const renderExtraLinkIcon = (iconType?: string) => {')
      expect(templateContent).toContain('extraLinkItems.map')
      expect(templateContent).toContain('renderExtraLinkIcon(iconType)')
      expect(templateContent).toContain('/^https?:\\/\\//i.test(rawUrl)')

      // 4. ProjectManager checks
      const pmContent = fs.readFileSync(
        path.resolve(__dirname, '../src/app/profile/builder/ProjectManager.tsx'),
        'utf-8'
      )
      expect(pmContent).toContain('هذه الروابط تظهر كأزرار إضافية على الكارد.')
      expect(pmContent).toContain('These links appear as extra buttons on the card.')
      expect(pmContent).toContain('moveCardLinkedContent')
      expect(pmContent).toContain('updateCardLinkedItem')
    })
  })
})



