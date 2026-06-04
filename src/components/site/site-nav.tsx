import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { driver, navLinks } from '../../content/driver'
import { BrandLogo } from './brand-logo'

// "Tran Nam Phong" → first names + the surname (rendered in papaya).
const words = driver.name.split(' ')
const lastName = words[words.length - 1]
const firstNames = words.slice(0, -1).join(' ')

const desktopLink =
  'btn-hazard inline-block pb-1 font-mono text-[0.72rem] uppercase tracking-[0.18em] text-muted transition-colors duration-200 hover:text-ink'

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

/** Slim sticky nav with a full-screen mobile menu. */
export function SiteNav() {
  const [open, setOpen] = useState(false)

  // While the mobile menu is open: lock body scroll and close on Escape.
  // Cleanup restores scroll so an unmount mid-open can never strand the page.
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

          <ul className="hidden items-center gap-7 md:flex">
            {navLinks.map((l) => (
              <li key={l.href}>
                <Link to={l.href} data-cursor activeProps={{ className: 'is-active text-papaya' }} className={desktopLink}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>

          {/* mobile menu trigger */}
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            data-cursor
            className="flex flex-col items-end gap-[5px] p-1 md:hidden"
          >
            <span className="h-[2px] w-6 bg-ink" />
            <span className="h-[2px] w-6 bg-ink" />
            <span className="h-[2px] w-4 bg-papaya" />
          </button>
        </nav>
      </header>

      {/* full-screen mobile overlay */}
      <div
        className={`fixed inset-0 flex flex-col bg-bg px-6 py-5 transition-all duration-300 ease-out sm:px-10 md:hidden ${
          open ? 'visible opacity-100' : 'invisible pointer-events-none -translate-y-2 opacity-0'
        }`}
        style={{ zIndex: 'var(--z-overlay)' }}
      >
        <div aria-hidden className="bg-telemetry-grid pointer-events-none absolute inset-0 opacity-25 [mask-image:radial-gradient(ellipse_at_top,#000,transparent_75%)]" />
        <div className="relative flex items-center justify-between">
          <Wordmark />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
            data-cursor
            className="font-mono text-[0.72rem] uppercase tracking-[0.2em] text-muted transition-colors hover:text-papaya"
          >
            Close &times;
          </button>
        </div>

        <nav className="relative flex flex-1 flex-col justify-center gap-1">
          {[{ label: 'Home', href: '/' as const }, ...navLinks].map((l) => (
            <Link
              key={l.href}
              to={l.href}
              onClick={() => setOpen(false)}
              data-cursor
              className="btn-hazard inline-block w-fit py-2 font-signature text-[clamp(2.2rem,11vw,4rem)] uppercase leading-none tracking-[0.02em] text-ink transition-colors duration-200 hover:text-papaya"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <a
          href={`mailto:${driver.email}`}
          onClick={() => setOpen(false)}
          data-cursor
          className="relative font-mono text-xs uppercase tracking-[0.2em] text-papaya [overflow-wrap:anywhere]"
        >
          {driver.email}
        </a>
      </div>
    </>
  )
}
