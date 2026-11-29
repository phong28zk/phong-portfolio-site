import { Link } from '@tanstack/react-router'
import { driver, navLinks } from '../../content/driver'
import { ModelCredit } from './model-credit'

const linkClass =
  'font-mono text-sm text-muted transition-colors duration-200 hover:text-accent'

/** Reusable site footer: sign-off, page + social links, copyright. */
export function SiteFooter() {
  return (
    <footer className="border-t border-line/70">
      <div className="mx-auto max-w-7xl px-6 pb-16 pt-16 sm:px-10">
        <div className="flex flex-col gap-12 md:flex-row md:items-end md:justify-between">
          <p className="font-display text-[clamp(2.5rem,7vw,5rem)] font-extrabold uppercase leading-[0.84] tracking-[-0.03em] text-ink">
            Always
            <br />
            pushing.
          </p>

          <nav className="flex flex-wrap gap-x-14 gap-y-8">
            <div>
              <p className="font-mono text-[0.62rem] uppercase tracking-[0.24em] text-silver">Pages</p>
              <ul className="mt-3 space-y-2.5">
                <li>
                  <Link to="/" data-cursor className={linkClass}>
                    Home
                  </Link>
                </li>
                {navLinks.map((l) => (
                  <li key={l.href}>
                    <Link to={l.href} data-cursor className={linkClass}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-mono text-[0.62rem] uppercase tracking-[0.24em] text-silver">Follow</p>
              <ul className="mt-3 space-y-2.5">
                <li>
                  <a href={`https://${driver.github}`} target="_blank" rel="noreferrer" data-cursor className={linkClass}>
                    GitHub
                  </a>
                </li>
                <li>
                  <a href={`https://${driver.linkedin}`} target="_blank" rel="noreferrer" data-cursor className={linkClass}>
                    LinkedIn
                  </a>
                </li>
              </ul>
            </div>
          </nav>
        </div>

        <div className="mt-16 flex flex-col gap-2 border-t border-line/70 pt-6 font-mono text-[0.68rem] uppercase tracking-[0.18em] text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>
            © 2026 {driver.name}
          </span>
          <span className="flex items-center gap-3">
            <span>{driver.location}</span>
            <span className="text-line">/</span>
            <span className="text-accent">No.{driver.number}</span>
          </span>
        </div>

        <div className="mt-6">
          <ModelCredit />
        </div>
      </div>
    </footer>
  )
}
