import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { driver } from '../../content/driver'
import { BrandLogo } from './brand-logo'
import { FullscreenMenu } from './fullscreen-menu'

// "Tran Nam Phong" → first names + the surname (rendered in papaya).
const words = driver.name.split(' ')
const lastName = words[words.length - 1]
const firstNames = words.slice(0, -1).join(' ')

function Wordmark() {
  return (
    <span className="flex items-center gap-3">
      <span className="flex h-7 w-7 items-center justify-center border border-papaya/70 text-papaya">
        <BrandLogo className="h-4 w-4" />
      </span>
      <span className="font-display text-sm font-bold uppercase tracking-[0.03em] text-ink">
        {firstNames} <span className="text-papaya">{lastName}</span>
      </span>
    </span>
  )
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

  // While the menu is open: lock body scroll and close on Escape. Cleanup
  // restores scroll so an unmount mid-open can never strand the page.
  useEffect(() => {
    if (!open) return
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <>
      <header
        className="fixed inset-x-0 top-0 border-b border-line/55 bg-bg/92 backdrop-blur-md"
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
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            aria-expanded={open}
            data-cursor
            className="btn-hazard group flex items-center gap-3 p-1 font-mono text-[0.72rem] uppercase tracking-[0.2em] text-muted transition-colors duration-200 hover:text-ink"
          >
            <span>Menu</span>
            <span aria-hidden className="flex flex-col items-end gap-[5px]">
              <span className="h-[2px] w-6 bg-ink transition-colors group-hover:bg-papaya" />
              <span className="h-[2px] w-6 bg-ink transition-colors group-hover:bg-papaya" />
              <span className="h-[2px] w-4 bg-papaya" />
            </span>
          </button>
        </nav>
      </header>

      <FullscreenMenu open={open} onClose={() => setOpen(false)} />
    </>
  )
}
