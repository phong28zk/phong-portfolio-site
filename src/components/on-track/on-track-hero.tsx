import { TelemetryBar } from '../hero/telemetry-bar'

/** ON TRACK page hero: oversized title, positioning line, and career telemetry. */
export function OnTrackHero() {
  return (
    <header className="relative mx-auto max-w-7xl px-6 pt-10 pb-4 sm:px-10">
      <div
        aria-hidden
        className="pointer-events-none absolute right-0 top-0 h-[50vh] w-[50vh] rounded-full blur-[120px]"
        style={{ background: 'radial-gradient(circle, color-mix(in oklab, var(--color-accent) 14%, transparent), transparent 70%)' }}
      />
      <p data-reveal className="font-mono text-xs uppercase tracking-[0.3em] text-accent">
        On Track // 2024–26
      </p>
      <h1
        data-reveal
        className="mt-4 font-signature text-[clamp(3rem,12vw,6rem)] uppercase leading-[0.9] tracking-[0.02em] text-ink"
      >
        On Track
      </h1>
      <p data-reveal className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
        Two years in production: frontends across Web2, Web3 and internal tools, built on the surfaces
        most teams route around.
      </p>
      <div data-reveal className="mt-14">
        <TelemetryBar />
      </div>
    </header>
  )
}
