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
  // The frame reloads when `html` changes. Keep the previous height and fade
  // back in only once the new document has loaded, so a reload never shows a
  // blank flash and never shifts the outer scroll position. On first mount
  // (SSR/hydration) the srcDoc document can finish loading BEFORE this effect
  // attaches its `load` listener, so a frame whose document is already
  // complete is shown immediately — never hidden waiting for a missed event.
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (el.contentDocument && el.contentDocument.readyState !== 'loading') {
      setReady(true)
    } else {
      setReady(false)
    }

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
    const markReady = () => {
      measure()
      setReady(true)
    }
    el.addEventListener('load', markReady)

    let detach: (() => void) | null = null
    const wire = () => {
      detach?.()
      detach = null
      const doc = el.contentDocument
      if (doc && editRef.current) {
        detach = attachInlineEdit(doc, { onCommit: (p, v) => editRef.current?.(p, v) })
      }
    }
    // The frame grows to its content and never scrolls itself, so in-page
    // anchors (#about) must scroll the OUTER page, and links must not
    // navigate inside the frame.
    let detachNav: (() => void) | null = null
    const wireNav = () => {
      detachNav?.()
      detachNav = null
      const doc = el.contentDocument
      if (!doc || editRef.current) return
      const onClick = (ev: MouseEvent) => {
        if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey) return
        const a = (ev.target as Element | null)?.closest?.('a')
        const href = a?.getAttribute('href')
        if (!a || !href) return
        if (href.startsWith('#')) {
          ev.preventDefault()
          const id = decodeURIComponent(href.slice(1))
          const target = id ? doc.getElementById(id) : null
          const top = target ? el.getBoundingClientRect().top + window.scrollY + target.getBoundingClientRect().top : 0
          window.scrollTo({ top: Math.max(0, top - 8), behavior: 'smooth' })
          try { window.history.replaceState(null, '', id ? '#' + id : window.location.pathname) } catch { /* ignore */ }
        } else if (/^https?:\/\//i.test(href)) {
          ev.preventDefault()
          if (new URL(href).origin === window.location.origin) window.location.assign(href)
          else window.open(href, '_blank', 'noopener,noreferrer')
        } else if (href.startsWith('/')) {
          ev.preventDefault()
          window.location.assign(href)
        }
      }
      doc.addEventListener('click', onClick)
      detachNav = () => doc.removeEventListener('click', onClick)
    }
    el.addEventListener('load', wireNav)
    const navTimer = window.setTimeout(wireNav, 100)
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
      el.removeEventListener('load', markReady)
      el.removeEventListener('load', wire)
      window.clearTimeout(wireTimer)
      detach?.()
      detachNav?.()
      window.clearTimeout(navTimer)
      el.removeEventListener('load', wireNav)
    }
  }, [html])

  return (
    <iframe
      ref={ref}
      srcDoc={html}
      title={title || 'Portfolio'}
      className="block w-full border-0"
      style={{
        height,
        minHeight: 600,
        opacity: ready ? 1 : 0,
        transition: 'opacity .18s ease',
      }}
      scrolling="no"
    />
  )
}
