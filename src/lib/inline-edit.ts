/* eslint-disable @typescript-eslint/no-explicit-any */
// Inline click-to-edit helpers for the builder preview.
// applyInlineEdit writes a value into the builder profile by path, into the
// current-language key when the stored value is a localized {en, ar} object.

import { uploadToCloudinary } from '@/lib/cloudinary'

type Lang = 'ar' | 'en'

function setLeaf(container: any, key: string | number, value: string, lang: Lang) {
  const cur = container[key]
  if (cur && typeof cur === 'object' && !Array.isArray(cur)) {
    container[key] = { ...cur, [lang]: value }
  } else {
    container[key] = value
  }
}

function walk(root: any, parts: string[], value: string, lang: Lang): boolean {
  let node = root
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i]
    const next = node?.[p]
    if (next === undefined || next === null) return false
    node[p] = Array.isArray(next) ? [...next] : { ...next }
    node = node[p]
  }
  setLeaf(node, parts[parts.length - 1], value, lang)
  return true
}

export function applyInlineEdit(profile: any, path: string, value: string, lang: Lang): any {
  if (!profile) return profile
  const next: any = { ...profile }
  if (path.startsWith('profile.')) {
    const field = path.slice('profile.'.length)
    if (field === 'avatarUrl') {
      next.avatarUrl = value
      return next
    }
    if (!['displayName', 'professionalTitle', 'bio'].includes(field)) return profile
    // Builder stores these per language in `localized`; flat field mirrors English.
    const loc = { ...(next.localized || {}) }
    loc[field] = { ...(loc[field] && typeof loc[field] === 'object' ? loc[field] : {}), [lang]: value }
    next.localized = loc
    if (lang === 'en' || !next[field]) next[field] = value
    return next
  }
  if (path.startsWith('proj.')) {
    const rest = path.slice(5)
    const dot = rest.lastIndexOf('.')
    const id = rest.slice(0, dot)
    const field = rest.slice(dot + 1)
    if (!Array.isArray(next.projectPages)) return profile
    next.projectPages = next.projectPages.map((p: any) => {
      if (String(p?.id) !== id) return p
      const copy = { ...p }
      setLeaf(copy, field, value, lang)
      return copy
    })
    return next
  }
  if (path.startsWith('sec.')) {
    const rest = path.slice(4)
    let key: string
    let tail: string
    if (rest.startsWith('@')) {
      const d = rest.indexOf('.')
      key = rest.slice(0, d)
      tail = rest.slice(d + 1)
    } else {
      const d = rest.indexOf('.')
      key = rest.slice(0, d)
      tail = rest.slice(d + 1)
    }
    const parts = tail.split('.')
    let idx = 0
    let changed = false
    next.pages = (Array.isArray(next.pages) ? next.pages : []).map((page: any) => {
      if (!Array.isArray(page?.sections)) return page
      return {
        ...page,
        sections: page.sections.map((s: any) => {
          const myKey = s && typeof s.id === 'string' && s.id ? s.id : `@${idx}`
          idx += 1
          if (myKey !== key || changed) return s
          const copy = { ...s, content: { ...(s.content || {}) } }
          if (walk(copy.content, parts, value, lang)) changed = true
          return changed ? copy : s
        }),
      }
    })
    return changed ? next : profile
  }
  return profile
}

/** Collect editable string leaves: current-language text -> path (unique only). */
export function collectTextIndex(profile: any, lang: Lang): Map<string, string | null> {
  const index = new Map<string, string | null>()
  const add = (text: unknown, path: string) => {
    if (typeof text !== 'string') return
    const t = text.trim()
    if (t.length < 2) return
    index.set(t, index.has(t) ? null : path)
  }
  const pick = (v: any): string | undefined =>
    typeof v === 'string' ? v : v && typeof v === 'object' && !Array.isArray(v) ? (v[lang] ?? v.en ?? v.ar) : undefined
  const loc = profile?.localized || {}
  add(pick(loc.displayName) || profile?.displayName, 'profile.displayName')
  add(pick(loc.professionalTitle) || profile?.professionalTitle, 'profile.professionalTitle')
  add(pick(loc.bio) || profile?.bio, 'profile.bio')
  for (const p of profile?.projectPages || []) {
    add(pick(p?.title), `proj.${p.id}.title`)
    add(pick(p?.description), `proj.${p.id}.description`)
  }
  let i = 0
  for (const page of profile?.pages || []) {
    for (const s of page?.sections || []) {
      const key = s && typeof s.id === 'string' && s.id ? s.id : `@${i}`
      i += 1
      const visit = (node: any, path: string, depth: number) => {
        if (depth > 5 || node === null || node === undefined) return
        const str = pick(node)
        if (typeof str === 'string' && !(typeof node === 'object' && node && !('en' in node) && !('ar' in node))) {
          if (!/^(https?:|\/|data:|#)/.test(str)) add(str, `sec.${key}.${path}`)
          return
        }
        if (Array.isArray(node)) node.forEach((n, k) => visit(n, `${path}.${k}`, depth + 1))
        else if (typeof node === 'object') Object.entries(node).forEach(([k, v]) => visit(v, `${path}.${k}`, depth + 1))
      }
      Object.entries(s?.content || {}).forEach(([k, v]) => visit(v, k, 0))
    }
  }
  return index
}

/**
 * Attach click-to-edit to a document. Elements with data-f are edited by path.
 * When `matchByText` is set (Classic and other inline templates), a leaf text
 * element whose text uniquely equals a profile string is edited instead.
 */
/** Small transient toast inside the editor document (no native alerts). */
function showInlineToast(doc: Document, message: string) {
  const el = doc.createElement('div')
  el.textContent = message
  el.setAttribute(
    'style',
    'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#111827;color:#f9fafb;font:13px/1.4 system-ui,sans-serif;padding:10px 16px;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.25);z-index:99999;max-width:80vw;text-align:center;direction:auto',
  )
  ;(doc.body || doc.documentElement).appendChild(el)
  setTimeout(() => el.remove(), 4000)
}

/** Small link-URL popover replacing window.prompt (no native dialogs). */
function showLinkPopover(doc: Document, current: string, onSubmit: (value: string) => void) {
  const overlay = doc.createElement('div')
  overlay.setAttribute(
    'style',
    'position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:99998;display:flex;align-items:center;justify-content:center',
  )
  const card = doc.createElement('div')
  card.setAttribute(
    'style',
    'background:#ffffff;border-radius:14px;padding:18px;width:min(360px,90vw);box-shadow:0 16px 48px rgba(0,0,0,.3);font:14px/1.4 system-ui,sans-serif;direction:ltr',
  )
  const label = doc.createElement('div')
  label.textContent = 'Link URL'
  label.setAttribute('style', 'font-weight:600;margin-bottom:8px;color:#111827')
  const input = doc.createElement('input')
  input.type = 'url'
  input.value = current
  input.setAttribute(
    'style',
    'width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #d1d5db;border-radius:9px;font:inherit;margin-bottom:12px;outline:none',
  )
  const row = doc.createElement('div')
  row.setAttribute('style', 'display:flex;justify-content:flex-end;gap:8px')
  const cancel = doc.createElement('button')
  cancel.type = 'button'
  cancel.textContent = 'Cancel'
  cancel.setAttribute(
    'style',
    'padding:8px 14px;border:1px solid #d1d5db;background:#ffffff;border-radius:9px;font:inherit;cursor:pointer;color:#374151',
  )
  const ok = doc.createElement('button')
  ok.type = 'button'
  ok.textContent = 'Save'
  ok.setAttribute(
    'style',
    'padding:8px 14px;border:none;background:#2563eb;color:#ffffff;border-radius:9px;font:inherit;font-weight:600;cursor:pointer',
  )
  row.appendChild(cancel)
  row.appendChild(ok)
  card.appendChild(label)
  card.appendChild(input)
  card.appendChild(row)
  overlay.appendChild(card)
  const close = () => overlay.remove()
  cancel.addEventListener('click', close)
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close()
  })
  ok.addEventListener('click', () => {
    const value = input.value.trim()
    close()
    onSubmit(value)
  })
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      ok.click()
    } else if (e.key === 'Escape') {
      close()
    }
  })
  ;(doc.body || doc.documentElement).appendChild(overlay)
  input.focus()
  input.select()
}

export function attachInlineEdit(
  root: Document | HTMLElement,
  opts: {
    getIndex?: () => Map<string, string | null>
    onCommit: (path: string, value: string) => void
  },
): () => void {
  const doc: Document = (root as any).ownerDocument || (root as Document)
  const style = doc.createElement('style')
  style.textContent =
    '[data-f]:hover,[data-inline-hot]:hover{outline:1.5px dashed #e11d48;outline-offset:2px;cursor:text}img[data-img]:hover{outline:2px dashed #e11d48;outline-offset:-2px;cursor:pointer}[data-link]:hover{outline:1.5px dashed #2563eb;outline-offset:2px}img[data-uploading]{opacity:.45}[data-inline-editing]{outline:2px solid #e11d48!important;outline-offset:2px;background:rgba(225,29,72,.08)}'
  ;(doc.head || doc.documentElement).appendChild(style)

  const onClick = (ev: Event) => {
    const target = ev.target as HTMLElement | null
    if (!target || !target.closest) return
    if (target.closest('[data-inline-editing]')) return
    const imgEl = target.closest('img[data-img]') as HTMLImageElement | null
    const linkEl = target.closest('[data-link]') as HTMLElement | null
    const textHit = target.closest('[data-f]')
    const mouse = ev as MouseEvent
    if (linkEl && !textHit && (!imgEl || mouse.shiftKey)) {
      ev.preventDefault()
      ev.stopPropagation()
      const path = linkEl.getAttribute('data-link') || ''
      const cur = linkEl.getAttribute('href') || ''
      showLinkPopover(doc, cur, (val) => {
        if (!/^(https?:\/\/|mailto:|tel:|\/)/i.test(val)) {
          showInlineToast(doc, 'Link must start with https://, http://, mailto:, tel: or /')
          return
        }
        if (val !== cur) opts.onCommit(path, val)
      })
      return
    }
    if (imgEl && !textHit) {
      ev.preventDefault()
      ev.stopPropagation()
      const path = imgEl.getAttribute('data-img') || ''
      const input = doc.createElement('input')
      input.type = 'file'
      input.accept = 'image/*'
      input.style.display = 'none'
      input.addEventListener('change', async () => {
        const file = input.files?.[0]
        input.remove()
        if (!file) return
        imgEl.setAttribute('data-uploading', '')
        try {
          const res = await uploadToCloudinary(file)
          opts.onCommit(path, res.url)
        } catch (err) {
          console.error(err)
          showInlineToast(doc, 'Image upload failed')
        } finally {
          imgEl.removeAttribute('data-uploading')
        }
      })
      ;(doc.body || doc.documentElement).appendChild(input)
      input.click()
      return
    }
    let el: HTMLElement | null = target.closest('[data-f]')
    let path = el?.getAttribute('data-f') || ''
    if (!el && opts.getIndex) {
      let cand: HTMLElement | null = target
      while (cand && cand !== (doc.body as HTMLElement)) {
        if (cand.children.length === 0 || Array.from(cand.children).every((c) => c.tagName === 'BR')) break
        cand = cand.parentElement
      }
      if (cand && cand !== doc.body) {
        const text = (cand.textContent || '').replace(/\s+/g, ' ').trim()
        const hit = opts.getIndex().get(text)
        if (hit) {
          el = cand
          path = hit
          el.setAttribute('data-inline-hot', '')
        }
      }
    }
    if (!el || !path) return
    ev.preventDefault()
    ev.stopPropagation()
    const node = el
    const original = node.innerText ?? node.textContent ?? ''
    node.setAttribute('data-inline-editing', '')
    node.setAttribute('contenteditable', 'plaintext-only')
    if (node.contentEditable !== 'plaintext-only') node.setAttribute('contenteditable', 'true')
    node.focus()
    const sel = doc.getSelection?.()
    if (sel) {
      const r = doc.createRange()
      r.selectNodeContents(node)
      sel.removeAllRanges()
      sel.addRange(r)
    }
    const multiline = /(bio|description|text)$/.test(path)
    const finish = (commit: boolean) => {
      node.removeEventListener('blur', onBlur)
      node.removeEventListener('keydown', onKey)
      node.removeAttribute('contenteditable')
      node.removeAttribute('data-inline-editing')
      const raw = (node.innerText ?? node.textContent ?? '').replace(/\u00a0/g, ' ')
      const value = (multiline ? raw.trim() : raw.replace(/\s*\n+\s*/g, ' ').trim())
      if (commit && value && value !== original.replace(/\s*\n+\s*/g, multiline ? '\n' : ' ').trim()) {
        opts.onCommit(path, value)
      } else if (!commit) {
        node.textContent = original
      }
    }
    const onBlur = () => finish(true)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        finish(false)
      } else if (e.key === 'Enter' && (!multiline || !e.shiftKey)) {
        e.preventDefault()
        node.blur()
      }
    }
    node.addEventListener('blur', onBlur)
    node.addEventListener('keydown', onKey)
  }
  doc.addEventListener('click', onClick, true)
  return () => {
    doc.removeEventListener('click', onClick, true)
    style.remove()
  }
}
