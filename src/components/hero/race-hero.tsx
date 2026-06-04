import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { Link } from '@tanstack/react-router'
import { driver } from '../../content/driver'
import { useReducedMotion } from '../../lib/use-reduced-motion'
import { TelemetryBar } from './telemetry-bar'

export function RaceHero() {
  const root = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    if (reduced || !root.current) return
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
      tl.from('[data-hero-line]', { yPercent: 118, duration: 0.95, stagger: 0.12 }, 0.05)
        .from('[data-reveal]', { y: 22, autoAlpha: 0, duration: 0.8, stagger: 0.09 }, 0.4)
    }, root)
    return () => ctx.revert()
  }, [reduced])

  return (
    <section
      ref={root}
      className="relative flex min-h-screen flex-col overflow-hidden bg-bg"
    >
      {/* atmosphere */}
      <div aria-hidden className="bg-telemetry-grid pointer-events-none absolute inset-0 opacity-[0.5] [mask-image:radial-gradient(ellipse_at_60%_30%,#000,transparent_75%)]" />
      <div aria-hidden className="pointer-events-none absolute right-[-10%] top-[-10%] h-[70vh] w-[70vh] rounded-full blur-[120px]" style={{ background: 'radial-gradient(circle, color-mix(in oklab, var(--color-papaya) 16%, transparent), transparent 70%)' }} />

      <div className="relative z-[2] mx-auto flex w-full max-w-7xl flex-1 items-center px-6 pt-28 pb-10 sm:px-10 lg:pt-24">
        <div className="w-full max-w-5xl">
          {/* text block */}
          <div>
            <div data-reveal className="mb-7 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[0.7rem] uppercase tracking-[0.22em] text-muted">
              <span className="flex items-center gap-2 text-ink">
                <span className="anim-pulse inline-block h-2 w-2 rounded-full bg-papaya" />
                {driver.status}
              </span>
              <span className="text-line">/</span>
              <span>{driver.location}</span>
            </div>

            <h1 className="font-signature uppercase leading-[1.02] tracking-[0.02em] text-ink">
              {driver.nameLines.map((line) => (
                <span key={line} className="reveal-mask block">
                  <span
                    data-hero-line
                    className={`reveal-line block text-[clamp(2.9rem,8.4vw,6.4rem)] ${line === 'PHONG' ? 'text-papaya' : ''}`}
                  >
                    {line}
                  </span>
                </span>
              ))}
            </h1>

            <p data-reveal className="mt-6 flex flex-wrap items-center gap-3 font-mono text-sm uppercase tracking-[0.2em] text-papaya">
              {driver.title}
              <span className="hidden text-line sm:inline">//</span>
              <span className="rounded-sm border border-line px-2 py-1 text-[0.7rem] tracking-[0.18em] text-silver">
                {driver.teamBadge}
              </span>
            </p>

            <p data-reveal className="mt-7 max-w-[56ch] text-lg leading-relaxed text-muted">
              {driver.tagline}
            </p>

            <div data-reveal className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                to="/on-track"
                data-cursor
                className="group clip-chamfer btn-hazard inline-flex items-center gap-2 bg-papaya px-6 py-3.5 font-mono text-[0.78rem] font-semibold uppercase tracking-[0.16em] text-ink-pit transition-colors duration-300 hover:bg-papaya-hi"
              >
                View featured products
                <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-1">&rarr;</span>
              </Link>
              <a
                href={`mailto:${driver.email}`}
                data-cursor
                className="clip-chamfer btn-hazard inline-flex items-center gap-2 bg-surface px-6 py-3.5 font-mono text-[0.78rem] font-semibold uppercase tracking-[0.16em] text-ink transition-colors duration-300 hover:bg-line"
              >
                Get in touch
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-[2] mx-auto w-full max-w-7xl px-6 pb-10 sm:px-10">
        <TelemetryBar />
      </div>
    </section>
  )
}
