import { useRef } from 'react'
import { Link } from '@tanstack/react-router'
import { useScrollReveal } from '../../lib/use-scroll-reveal'
import { OnTrackHero } from './on-track-hero'
import { SectionHeading } from '../site/section-heading'
import { RaceResults } from './race-results'
import { Seasons } from './seasons'
import { CareerTrackMap } from '../visuals/career-track-map'

export function OnTrackPage() {
  const scope = useRef<HTMLElement>(null)
  useScrollReveal(scope)

  return (
    <main ref={scope} className="pb-24 pt-28">
      <OnTrackHero />

      <section className="mx-auto max-w-7xl px-6 py-20 sm:px-10">
        <SectionHeading
          code="Featured products"
          title="Featured Products"
          intro="Client products and my own builds, with the hardest surfaces named clearly. Open any product for the detail."
        />
        <RaceResults />
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20 sm:px-10">
        <SectionHeading code="Experience" title="Experience" intro="Production roles and the work shipped inside them." />
        <CareerTrackMap />
        <Seasons />
      </section>

      <section className="mx-auto max-w-7xl px-6 sm:px-10">
        <div
          data-reveal
          className="flex flex-col items-start justify-between gap-6 border-t border-line/70 pt-14 sm:flex-row sm:items-center"
        >
          <p className="max-w-md font-display text-2xl font-bold uppercase leading-tight tracking-tight text-ink sm:text-3xl">
            Available for frontend and forward-deployed AI engineering roles.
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
