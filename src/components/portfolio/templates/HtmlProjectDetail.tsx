/* eslint-disable @typescript-eslint/no-explicit-any */
'use client'

import { useMemo } from 'react'
import { renderHtmlProjectPage, type HtmlTemplateId } from '@/lib/html-templates'
import { HtmlTemplateFrame } from './HtmlTemplateFrame'

/** Project detail page rendered inside the portfolio's HTML template (Axel / Rayhan). */
export function HtmlProjectDetail({
  templateId,
  profile,
  projectPage,
  isFree,
  preview,
}: {
  templateId: HtmlTemplateId
  profile: any
  projectPage: any
  isFree?: boolean
  /** Builder preview: links stay inert. */
  preview?: boolean
}) {
  const html = useMemo(
    () => renderHtmlProjectPage(templateId, profile, Boolean(isFree), projectPage, { inert: Boolean(preview) }),
    [templateId, profile, projectPage, isFree, preview],
  )
  return <HtmlTemplateFrame
      html={html}
      title={String(projectPage?.title || profile?.displayName || 'Project')}
      onInlineEdit={preview ? () => {} : undefined}
    />
}
