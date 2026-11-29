import { kit } from '../../content/kit'

const total = kit.reduce((n, g) => n + g.items.length, 0)

/** GARAGE hero (dark): title, intro, and a spec readout of the kit size. */
export function GarageHero() {
  return (
    <header className="relative mx-auto max-w-7xl px-6 pt-10 pb-12 sm:px-10">
      <p data-reveal className="font-mono text-xs uppercase tracking-[0.3em] text-accent">
        Garage // the kit
      </p>
      <h1
        data-reveal
        className="mt-4 font-signature text-[clamp(3.3rem,13vw,6.6rem)] uppercase leading-[0.88] tracking-[-0.01em] text-ink"
      >
        Garage
      </h1>
      <p data-reveal className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
        The kit that does the work. Every tool here has shipped to production. The filled tiles are the
        daily tools.
      </p>
      <p data-reveal className="mt-8 font-mono text-xs uppercase tracking-[0.2em] text-silver">
        {total} tools · {kit.length} categories
      </p>
    </header>
  )
}
