import { Link } from '@tanstack/react-router'
import { driver, navLinks } from '../../content/driver'

/** Slim sticky nav: wordmark + No.28 plate, section links, contact. */
export function SiteNav() {
  return (
    <header
      className="fixed inset-x-0 top-0 border-b border-line/55 bg-bg/92 backdrop-blur-md"
      style={{ zIndex: 'var(--z-nav)' }}
    >
      {/* soft scrim keeps the nav legible over both dark and the pit-light section */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-full h-10 bg-gradient-to-b from-bg/60 to-transparent"
      />
      <nav className="relative mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-5 sm:px-10">
        <Link to="/" data-cursor className="flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center border border-papaya/70 font-mono text-xs font-semibold text-papaya">
            {driver.number}
          </span>
          <span className="font-display text-sm font-bold uppercase tracking-[0.03em] text-ink">
            {driver.name}
          </span>
        </Link>

        <ul className="hidden items-center gap-7 md:flex">
          {navLinks.map((l) => (
            <li key={l.href}>
              <Link
                to={l.href}
                data-cursor
                activeProps={{ className: 'text-papaya' }}
                className="font-mono text-[0.72rem] uppercase tracking-[0.18em] text-muted transition-colors duration-200 hover:text-ink"
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>

        <a
          href={`mailto:${driver.email}`}
          data-cursor
          className="font-mono text-[0.72rem] uppercase tracking-[0.18em] text-papaya md:hidden"
        >
          Contact
        </a>
      </nav>
    </header>
  )
}
