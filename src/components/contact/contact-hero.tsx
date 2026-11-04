import { useState } from 'react'
import { driver } from '../../content/driver'

const socials = [
  { label: 'GitHub', value: driver.github, href: `https://${driver.github}` },
  { label: 'LinkedIn', value: driver.linkedin, href: `https://${driver.linkedin}` },
  { label: 'Phone', value: driver.phone, href: `tel:${driver.phone.replace(/\s/g, '')}` },
]

/** Contact focal: availability, the oversized email, a copy affordance, and socials. */
export function ContactHero() {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(driver.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard blocked; the mailto link is the fallback */
    }
  }

  return (
    <section className="mx-auto w-full max-w-7xl px-6 py-12 sm:px-10">
      <p data-reveal className="font-mono text-xs uppercase tracking-[0.3em] text-accent">
        Contact // No.{driver.number}
      </p>

      <div
        data-reveal
        className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[0.72rem] uppercase tracking-[0.2em] text-muted"
      >
        <span className="flex items-center gap-2 text-ink">
          <span className="anim-pulse inline-block h-2 w-2 rounded-full bg-accent" />
          {driver.status}
        </span>
        <span className="text-line">/</span>
        <span>{driver.location}</span>
      </div>

      <a
        data-reveal
        data-cursor
        href={`mailto:${driver.email}`}
        className="mt-10 block font-mono lowercase text-accent [overflow-wrap:anywhere] text-[clamp(1.15rem,5.6vw,3.5rem)] leading-[1.05] tracking-tight transition-colors duration-200 hover:text-accent-hi"
      >
        {driver.email}
      </a>

      <div data-reveal className="mt-8 flex flex-wrap items-center gap-4">
        <a
          href={`mailto:${driver.email}`}
          data-cursor
          className="clip-chamfer btn-hazard inline-flex items-center gap-2 bg-accent px-6 py-3.5 font-mono text-[0.78rem] font-semibold uppercase tracking-[0.16em] text-ink-pit transition-colors duration-300 hover:bg-accent-hi"
        >
          Send an email
          <span aria-hidden>&rarr;</span>
        </a>
        <button
          type="button"
          onClick={copy}
          data-cursor
          className="clip-chamfer btn-hazard inline-flex items-center gap-2 bg-surface px-6 py-3.5 font-mono text-[0.78rem] font-semibold uppercase tracking-[0.16em] text-ink transition-colors duration-300 hover:bg-line"
        >
          {copied ? 'Copied' : 'Copy address'}
        </button>
      </div>

      <p data-reveal className="mt-9 max-w-xl text-lg leading-relaxed text-muted">
        Open to frontend and forward-deployed AI engineering roles, freelance and collaborations.
        Replies usually land within a day.
      </p>

      <ul data-reveal className="mt-14 grid gap-x-10 gap-y-6 border-t border-line/70 pt-8 sm:grid-cols-3">
        {socials.map((s) => (
          <li key={s.label}>
            <p className="font-mono text-[0.62rem] uppercase tracking-[0.24em] text-silver">{s.label}</p>
            <a
              href={s.href}
              target={s.href.startsWith('http') ? '_blank' : undefined}
              rel="noreferrer"
              data-cursor
              className="mt-1.5 block font-mono text-sm text-ink [overflow-wrap:anywhere] transition-colors duration-200 hover:text-accent"
            >
              {s.value}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
