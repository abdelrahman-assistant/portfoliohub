/* eslint-disable @typescript-eslint/no-explicit-any */
'use client'

import { memo, useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { attachInlineEdit, collectTextIndex } from '@/lib/inline-edit'
import { ClassicTemplate } from '@/components/portfolio/templates/ClassicTemplate'
import { getPortfolioLang } from '@/lib/portfolio-language'
import { resolvePreviewTemplateId, type TemplateId } from '@/lib/templates'
import { isHtmlTemplateId } from '@/lib/html-templates'

// Rendered inline (no iframe) inside a fixed-width preview box. The template
// switches to container-query breakpoints (`cq-md:` …), so its layout follows
// the box width rather than the browser window. `transform` + `contain:
// paint` also make this wrapper the containing block for the template's
// `fixed` nav/bottom-bar/lightbox, keeping them inside the frame.
function LivePreviewImpl({
  profile,
  isFree = false,
  onThemeChange,
  templateOverride,
  onInlineEdit,
}: {
  profile: any
  isFree?: boolean
  onThemeChange?: (mode: 'light' | 'dark') => void
  // Preview-only template selection (never persisted): the builder passes
  // `null` while browsing so the SAVED `appearance.template` resolves.
  templateOverride?: TemplateId | null
  // Inline click-to-edit: (path, value) applied to the builder profile.
  onInlineEdit?: (path: string, value: string) => void
}) {
  const appearance = profile?.appearance || {}
  const isAr = getPortfolioLang(appearance) === 'ar'
  const templateId = resolvePreviewTemplateId(appearance, templateOverride)

  // The editorial implementation is code-split: its chunk (Playfair Display +
  // scoped CSS) loads only when the editorial look is actually previewed.
  // Classic stays statically imported because it is the default template.
  const [Editorial, setEditorial] = useState<ComponentType<{
    profile: any
    isFree?: boolean
    preview?: boolean
    onThemeChange?: (mode: 'light' | 'dark') => void
  }> | null>(null)

  // HTML templates (rayhan / axel) are code-split the same way: one chunk
  // with both standalone documents, loaded only when one is previewed.
  const [HtmlTpl, setHtmlTpl] = useState<ComponentType<{
    templateId: 'rayhan' | 'axel'
    profile: any
    isFree?: boolean
    onInlineEdit?: (path: string, value: string) => void
  }> | null>(null)

  const scrollRef = useRef<HTMLDivElement | null>(null)
  const textIndex = useMemo(
    () => collectTextIndex(profile, isAr ? 'ar' : 'en'),
    [profile, isAr],
  )
  const indexRef = useRef(textIndex)
  indexRef.current = textIndex
  const editRef = useRef(onInlineEdit)
  editRef.current = onInlineEdit
  const isHtml = isHtmlTemplateId(templateId)
  // Classic / editorial render inline: map clicked text back to its field.
  useEffect(() => {
    const root = scrollRef.current
    if (!root || isHtml || !editRef.current) return
    return attachInlineEdit(root, {
      getIndex: () => indexRef.current,
      onCommit: (p, v) => editRef.current?.(p, v),
    })
  }, [isHtml, templateId, !!onInlineEdit])

  useEffect(() => {
    if (templateId !== 'editorial-marketing') return
    let cancelled = false
    import('@/components/portfolio/templates/EditorialMarketingTemplate').then(
      (mod) => {
        if (!cancelled) setEditorial(() => mod.EditorialMarketingTemplate)
      },
    )
    return () => {
      cancelled = true
    }
  }, [templateId])

  useEffect(() => {
    if (!isHtmlTemplateId(templateId)) return
    let cancelled = false
    import('@/components/portfolio/templates/HtmlTemplateSwitch').then((mod) => {
      if (!cancelled) setHtmlTpl(() => mod.HtmlTemplateSwitch)
    })
    return () => {
      cancelled = true
    }
  }, [templateId])

  return (
    <div
      className="@container relative w-full h-full overflow-hidden isolate"
      style={{ transform: 'translateZ(0)', contain: 'paint' }}
      data-builder-preview-surface={
        process.env.NODE_ENV === 'production' ? undefined : ''
      }
      data-builder-preview-template={
        process.env.NODE_ENV === 'production' ? undefined : templateId
      }
    >
      <div
        data-preview-scroll
        ref={scrollRef}
        className="w-full h-full overflow-y-auto scrollbar-thin scroll-smooth cq-md:[scroll-padding-top:5rem]"
        dir={isAr ? 'rtl' : 'ltr'}
      >
        {HtmlTpl && isHtmlTemplateId(templateId) ? (
          <HtmlTpl
            key={`html-${templateId}-${profile?.username || 'preview'}`}
            templateId={templateId}
            profile={profile}
            isFree={isFree}
            onInlineEdit={onInlineEdit}
          />
        ) : templateId === 'editorial-marketing' && Editorial ? (
          <Editorial
            key={`editorial-${profile?.username || 'preview'}`}
            profile={profile}
            isFree={isFree}
            preview
            onThemeChange={onThemeChange}
          />
        ) : (
          <ClassicTemplate
            key={`classic-${profile?.username || 'preview'}`}
            profile={profile}
            isFree={isFree}
            preview
            onThemeChange={onThemeChange}
          />
        )}
      </div>
    </div>
  )
}

// The deferred profile reference is the only thing that should re-render the
// (very large) template; form state changes in the builder must not.
export const LivePreview = memo(
  LivePreviewImpl,
  (prev, next) =>
    prev.profile === next.profile &&
    prev.isFree === next.isFree &&
    prev.onThemeChange === next.onThemeChange &&
    prev.templateOverride === next.templateOverride &&
    prev.onInlineEdit === next.onInlineEdit
)
