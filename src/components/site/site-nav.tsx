import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { BrandLogo } from './brand-logo'
import { FullscreenMenu } from './fullscreen-menu'
import { MenuBlueprintIcon } from './menu-blueprint-icon'

function Wordmark() {
  // The TNP28 wordmark (Tran Nam Phong, No.28) is the brand mark itself.
  return <BrandLogo className="h-5 w-auto sm:h-6" />
}

/**
 * Slim sticky top bar driving a full-screen overlay menu at ALL breakpoints
 * (no inline desktop link list). Left = wordmark, right = a single MENU trigger.
 * The overlay's open animation lives in <FullscreenMenu>; this owns the
 * robustness: body-scroll-lock + Escape-to-close while open. Close-on-link-click
 * is wired through the menu's `onClose`.
 */
export function SiteNav() {
  const [open, setOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  // While the menu is open: lock body scroll and close on Escape. Cleanup
  // restores scroll so an unmount mid-open can never strand the page.
  useEffect(() => {
    if (!open) return
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    const trigger = menuButtonRef.current
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKeyDown)
      // Closing (Escape, Close button or link) hands focus back to the trigger.
      trigger?.focus({ preventScroll: true })
    }
  }, [open])

  return (
    <>
      <header
        className="fixed inset-x-0 top-0 border-b border-line-strong bg-bg/55 backdrop-blur-[10px] backdrop-saturate-150"
        style={{ zIndex: 'var(--z-nav)' }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-full h-10 bg-gradient-to-b from-bg/60 to-transparent"
        />
        <nav className="relative mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-5 sm:px-10">
          <Link to="/" data-cursor>
            <Wordmark />
          </Link>

          {/* Single overlay-menu trigger, visible at every breakpoint. */}
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            aria-expanded={open}
            data-cursor
            className="btn-hazard group flex items-center gap-3 p-1 font-mono text-[0.72rem] uppercase tracking-[0.2em] text-muted transition-colors duration-200 hover:text-ink"
          >
            <span>Menu</span>
            <MenuBlueprintIcon host={menuButtonRef} />
          </button>
        </nav>
      </header>

      <FullscreenMenu open={open} onClose={() => setOpen(false)} />
    </>
  )
}
