'use client'

import { useEffect } from 'react'
import type { AdminLang } from '@/lib/admin-i18n'

type Dict = { exact: Record<string, string>; patterns: [string, string][] }

const ATTRS = ['placeholder', 'title', 'aria-label', 'alt']
let cache: Promise<Dict | null> | null = null

function load(): Promise<Dict | null> {
  if (!cache) {
    cache = fetch('/admin/i18n', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
  }
  return cache
}

/**
 * Renders the whole admin panel in Arabic. The server sets `dir` and the
 * language; this component translates every text node, placeholder, title and
 * aria-label from one dictionary (served by /admin/i18n) and keeps doing so
 * as React updates the page. English mode is the untouched source.
 */
export function AdminTranslator({ lang }: { lang: AdminLang }) {
  useEffect(() => {
    const root = document.documentElement
    const prevDir = root.dir
    const prevLang = root.lang
    root.dir = lang === 'ar' ? 'rtl' : 'ltr'
    root.lang = lang
    if (lang !== 'ar') {
      return () => {
        root.dir = prevDir
        root.lang = prevLang
      }
    }

    let stop = false
    let observer: MutationObserver | null = null
    const originalTitle = document.title

    load().then((dict) => {
      if (!dict || stop) return
      const regs = dict.patterns.map(([p, r]) => [new RegExp('^' + p + '$'), r] as [RegExp, string])
      const tr = (raw: string): string | null => {
        const key = raw.replace(/\s+/g, ' ').trim()
        if (!key) return null
        const hit = dict.exact[key]
        if (hit !== undefined) return hit
        for (const [re, out] of regs) {
          const m = key.match(re)
          if (m) {
            return out.replace(/\$(\d)/g, (_, i) => {
              const g = m[Number(i)] ?? ''
              return dict.exact[g] ?? g
            })
          }
        }
        return null
      }
      const fixText = (n: Text) => {
        const v = n.nodeValue
        if (!v) return
        const out = tr(v)
        if (out !== null && out !== v.trim()) {
          const lead = v.match(/^\s*/)?.[0] ?? ''
          const trail = v.match(/\s*$/)?.[0] ?? ''
          n.nodeValue = lead + out + trail
        }
      }
      const fixEl = (el: Element) => {
        for (const a of ATTRS) {
          const v = el.getAttribute(a)
          if (v) {
            const out = tr(v)
            if (out !== null && out !== v) el.setAttribute(a, out)
          }
        }
      }
      const walk = (node: Node) => {
        if (node.nodeType === 3) return fixText(node as Text)
        if (node.nodeType !== 1) return
        const el = node as Element
        const tag = el.tagName
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CODE' || tag === 'PRE' || tag === 'TEXTAREA') {
          fixEl(el)
          return
        }
        fixEl(el)
        el.childNodes.forEach(walk)
      }
      const fixTitle = () => {
        const out = tr(document.title)
        if (out !== null && out !== document.title) document.title = out
      }
      const run = () => {
        walk(document.body)
        fixTitle()
      }
      run()
      let scheduled = false
      observer = new MutationObserver((muts) => {
        if (scheduled) return
        scheduled = true
        requestAnimationFrame(() => {
          scheduled = false
          for (const m of muts) {
            if (m.type === 'characterData') fixText(m.target as Text)
            else if (m.type === 'attributes') fixEl(m.target as Element)
            else m.addedNodes.forEach(walk)
          }
          fixTitle()
        })
      })
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ATTRS,
      })
      observer.observe(document.querySelector('title') ?? document.head, { childList: true, subtree: true, characterData: true })
    })

    return () => {
      stop = true
      observer?.disconnect()
      document.title = originalTitle
      root.dir = prevDir
      root.lang = prevLang
    }
  }, [lang])

  return null
}
