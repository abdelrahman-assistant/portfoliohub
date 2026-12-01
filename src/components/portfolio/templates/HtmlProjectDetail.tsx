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
}: {
  templateId: HtmlTemplateId
  profile: any
  projectPage: any
  isFree?: boolean
}) {
  const html = useMemo(
    () => renderHtmlProjectPage(templateId, profile, Boolean(isFree), projectPage),
    [templateId, profile, projectPage, isFree],
  )
  return <HtmlTemplateFrame html={html} title={String(projectPage?.title || profile?.displayName || 'Project')} />
}
