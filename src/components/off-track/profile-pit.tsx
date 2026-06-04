import { bio } from '../../content/about'
import { driver } from '../../content/driver'

/** The single pit-light section: bio on cool silver. */
export function ProfilePit() {
  return (
    <section className="bg-pit text-ink-pit">
      <div className="mx-auto max-w-7xl px-6 py-24 sm:px-10">
        <div>
          <p data-reveal className="mb-3 font-mono text-xs uppercase tracking-[0.3em] text-papaya-dim">
            Profile // No.{driver.number}
          </p>
          <h2
            data-reveal
            className="font-display text-[clamp(2rem,5vw,3.25rem)] font-extrabold uppercase leading-[0.9] tracking-[-0.03em]"
          >
            {bio.heading}
          </h2>
          <div className="mt-6 space-y-4 text-lg leading-relaxed text-ink-pit/80">
            {bio.paragraphs.map((p) => (
              <p data-reveal key={p}>
                {p}
              </p>
            ))}
          </div>
          <dl data-reveal className="mt-9 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
            {bio.facts.map((f) => (
              <div key={f.label} className="border-t border-ink-pit/20 pt-3">
                <dt className="font-mono text-[0.6rem] uppercase tracking-[0.2em] text-papaya-dim">
                  {f.label}
                </dt>
                <dd className="mt-1.5 text-sm leading-snug">{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}
