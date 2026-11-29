/* eslint-disable @typescript-eslint/no-explicit-any */
'use client'

import { useMemo } from 'react'
import { renderHtmlTemplate } from '@/lib/html-templates'
import { HtmlTemplateFrame } from './HtmlTemplateFrame'

/** Rayhan — HTML template skin over the builder sections. */
export function RayhanTemplate({
  profile,
  isFree,
  onInlineEdit,
}: {
  profile: any
  isFree?: boolean
  onInlineEdit?: (path: string, value: string) => void
}) {
  const editable = Boolean(onInlineEdit)
  const html = useMemo(
    () => renderHtmlTemplate('rayhan', profile, Boolean(isFree), { editable }),
    [profile, isFree, editable],
  )
  const title = profile?.displayName || profile?.username || 'Portfolio'
  return <HtmlTemplateFrame html={html} title={String(title)} onInlineEdit={onInlineEdit} />
}
