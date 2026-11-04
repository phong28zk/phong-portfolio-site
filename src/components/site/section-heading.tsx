/** Section heading with a telemetry-style HUD kicker. `tone` adapts colors for the pit-light surface. */
export function SectionHeading({
  code,
  title,
  intro,
  tone = 'dark',
}: {
  code: string
  title: string
  intro?: string
  tone?: 'dark' | 'light'
}) {
  const light = tone === 'light'
  return (
    <div className="mb-12 max-w-2xl">
      <p
        data-reveal
        className={`mb-3 font-mono text-xs uppercase tracking-[0.3em] ${light ? 'text-accent-dim' : 'text-accent'}`}
      >
        {code}
      </p>
      <h2
        data-reveal
        className={`font-display text-[clamp(2rem,5vw,3.5rem)] font-extrabold uppercase leading-[0.9] tracking-[-0.03em] ${light ? 'text-ink-pit' : 'text-ink'}`}
      >
        {title}
      </h2>
      {intro && (
        <p
          data-reveal
          className={`mt-5 text-lg leading-relaxed ${light ? 'text-ink-pit/80' : 'text-muted'}`}
        >
          {intro}
        </p>
      )}
    </div>
  )
}
