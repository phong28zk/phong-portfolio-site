import { useRef } from 'react'
import { Link } from '@tanstack/react-router'
import { useScrollReveal } from '../../lib/use-scroll-reveal'
import { kit } from '../../content/kit'
import { GarageHero } from './garage-hero'
import { KitGroup } from './kit-group'
import { MarqueeBand } from '../site/marquee-band'

export function GaragePage() {
  const scope = useRef<HTMLElement>(null)
  useScrollReveal(scope)

  return (
    <main ref={scope} className="pt-28">
      <GarageHero />

      <div className="pb-8">
        <MarqueeBand variant="outline" />
      </div>

      <section className="mx-auto max-w-7xl px-6 pb-8 sm:px-10">
        {kit.map((g) => (
          <KitGroup key={g.group} group={g.group} items={g.items} />
        ))}
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-24 sm:px-10">
        <div
          data-reveal
          className="flex flex-col items-start justify-between gap-6 border-t border-line/70 pt-14 sm:flex-row sm:items-center"
        >
          <p className="max-w-md font-display text-2xl font-bold uppercase leading-tight tracking-tight text-ink sm:text-3xl">
            Put the kit to work.
          </p>
          <Link
            to="/contact"
            data-cursor
            className="clip-chamfer btn-hazard inline-flex shrink-0 items-center gap-2 bg-accent px-6 py-3.5 font-mono text-[0.78rem] font-semibold uppercase tracking-[0.16em] text-ink-pit transition-colors duration-300 hover:bg-accent-hi"
          >
            Get in touch
            <span aria-hidden>&rarr;</span>
          </Link>
        </div>
      </section>
    </main>
  )
}
