/* eslint-disable @typescript-eslint/no-explicit-any */
'use client'

import { AxelTemplate } from './AxelTemplate'
import { RayhanTemplate } from './RayhanTemplate'

/** Single lazy entry point for the HTML-based templates. */
export function HtmlTemplateSwitch({
  templateId,
  profile,
  isFree,
  onInlineEdit,
}: {
  templateId: 'rayhan' | 'axel'
  profile: any
  isFree?: boolean
  onInlineEdit?: (path: string, value: string) => void
}) {
  if (templateId === 'axel') return <AxelTemplate profile={profile} isFree={isFree} onInlineEdit={onInlineEdit} />
  return <RayhanTemplate profile={profile} isFree={isFree} onInlineEdit={onInlineEdit} />
}
