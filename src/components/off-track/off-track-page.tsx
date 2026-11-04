import { useRef } from 'react'
import { Link } from '@tanstack/react-router'
import { useScrollReveal } from '../../lib/use-scroll-reveal'
import { SectionHeading } from '../site/section-heading'
import { MarqueeBand } from '../site/marquee-band'
import { OffTrackHero } from './off-track-hero'
import { ProfilePit } from './profile-pit'
import { OpenSource } from './open-source'
import { EducationHonours } from './education-honours'

export function OffTrackPage() {
  const scope = useRef<HTMLElement>(null)
  useScrollReveal(scope)

  return (
    <main ref={scope} className="pt-28">
      <OffTrackHero />

      {/* the single pit-light contrast beat */}
      <ProfilePit />

      <div className="pt-10">
        <MarqueeBand direction={-1} />
      </div>

      <section className="mx-auto max-w-7xl px-6 py-24 sm:px-10">
        <SectionHeading
          code="Open source · on npm"
          title="Off-hours build"
          intro="Outside client work, this is what gets shipped."
        />
        <OpenSource />
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-24 sm:px-10">
        <SectionHeading code="Foundation" title="Education & Honours" />
        <EducationHonours />
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-24 sm:px-10">
        <div
          data-reveal
          className="flex flex-col items-start justify-between gap-6 border-t border-line/70 pt-14 sm:flex-row sm:items-center"
        >
          <p className="max-w-md font-display text-2xl font-bold uppercase leading-tight tracking-tight text-ink sm:text-3xl">
            Want the full picture?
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
