import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const editorial = readFileSync(
  resolve(process.cwd(), 'src/components/portfolio/templates/EditorialMarketingTemplate.tsx'),
  'utf8',
)
const css = readFileSync(
  resolve(process.cwd(), 'src/components/portfolio/templates/editorial.module.css'),
  'utf8',
)

describe('public mobile side drawer', () => {
  it('is opened by the public hamburger and closes with its own control', () => {
    expect(editorial).toContain('ref={menuToggleRef}')
    expect(editorial).toContain('onClick={() => setMenuOpen(true)}')
    expect(editorial).toContain('ref={drawerCloseRef}')
    expect(editorial).toContain('onClick={closeMenu}')
    expect(editorial).toContain('onClick={closeMenu}')
  })

  it('closes on Escape and locks page scroll while open', () => {
    expect(editorial).toContain("if (event.key === 'Escape') {")
    expect(editorial).toContain('menuToggleRef.current?.focus()')
    expect(editorial).toContain("document.body.style.overflow = 'hidden'")
  })

  it('uses a backdrop and dialog semantics', () => {
    expect(editorial).toContain("className={styles['emk__drawer-backdrop']}")
    expect(editorial).toContain('role="dialog"')
    expect(editorial).toContain('aria-modal="true"')
    expect(editorial).toContain('aria-labelledby="editorial-mobile-nav-title"')
  })

  it('slides from the writing-direction start edge for RTL and LTR', () => {
    expect(css).toContain('inset-inline-start: 0;')
    expect(css).toContain(".emk[dir='ltr'] .emk__drawer-panel { transform: translateX(-100%); }")
    expect(css).toContain(".emk[dir='rtl'] .emk__drawer-panel { transform: translateX(100%); }")
    expect(css).toContain('.emk__drawer-panel--open { transform: translateX(0) !important; }')
  })

  it('links to the visible sections and closes after navigation', () => {
    const drawerBlock = editorial.slice(
      editorial.indexOf('id="editorial-mobile-nav"'),
      editorial.indexOf('{/* ────────────────────────────── hero'),
    )
    expect(drawerBlock).toContain('quickLinks.map')
    expect(drawerBlock).toContain('onClick={closeMenu}')
  })

  it('does not touch the Builder side panels', () => {
    expect(editorial).not.toContain('leftPanelCollapsed')
    expect(editorial).not.toContain('rightPanelCollapsed')
  })
})
