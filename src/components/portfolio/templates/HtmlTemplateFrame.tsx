'use client'

import { useEffect, useRef, useState } from 'react'
import { attachInlineEdit } from '@/lib/inline-edit'

/**
 * Renders a complete standalone HTML document (an HTML template) inside an
 * iframe so its global CSS and layout never leak into the app shell.
 *
 * The frame is same-origin (`srcDoc`), so the height is measured from the
 * document itself and the iframe grows to fit: the published page scrolls as
 * one normal page, with no inner scrollbar.
 */
export function HtmlTemplateFrame({
  html,
  title,
  onInlineEdit,
}: {
  html: string
  title?: string
  onInlineEdit?: (path: string, value: string) => void
}) {
  const editRef = useRef(onInlineEdit)
  editRef.current = onInlineEdit
  const ref = useRef<HTMLIFrameElement | null>(null)
  const [height, setHeight] = useState(1200)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const measure = () => {
      const doc = el.contentDocument
      if (!doc) return
      const next = Math.max(
        doc.documentElement?.scrollHeight ?? 0,
        doc.body?.scrollHeight ?? 0,
        doc.body?.offsetHeight ?? 0,
      )
      if (next > 0) setHeight(next)
    }

    const timers = [60, 250, 700, 1500, 3000].map((ms) => window.setTimeout(measure, ms))
    el.addEventListener('load', measure)

    let detach: (() => void) | null = null
    const wire = () => {
      detach?.()
      detach = null
      const doc = el.contentDocument
      if (doc && editRef.current) {
        detach = attachInlineEdit(doc, { onCommit: (p, v) => editRef.current?.(p, v) })
      }
    }
    el.addEventListener('load', wire)
    const wireTimer = window.setTimeout(wire, 100)

    let observer: ResizeObserver | null = null
    const attach = window.setTimeout(() => {
      const doc = el.contentDocument
      if (doc?.body && typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(() => measure())
        observer.observe(doc.body)
      }
      measure()
    }, 120)

    return () => {
      timers.forEach((t) => window.clearTimeout(t))
      window.clearTimeout(attach)
      observer?.disconnect()
      el.removeEventListener('load', measure)
      el.removeEventListener('load', wire)
      window.clearTimeout(wireTimer)
      detach?.()
    }
  }, [html])

  return (
    <iframe
      ref={ref}
      srcDoc={html}
      title={title || 'Portfolio'}
      className="block w-full border-0"
      style={{ height, minHeight: 600 }}
      scrolling="no"
    />
  )
}
