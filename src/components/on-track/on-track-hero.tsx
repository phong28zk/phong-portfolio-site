import { TelemetryBar } from '../hero/telemetry-bar'

/** ON TRACK page hero: oversized title, positioning line, and career telemetry. */
export function OnTrackHero() {
  return (
    <header className="relative mx-auto max-w-7xl px-6 pt-10 pb-4 sm:px-10">
      <p data-reveal className="font-mono text-xs uppercase tracking-[0.3em] text-accent">
        On Track // 2024–26
      </p>
      <h1
        data-reveal
        className="mt-4 font-signature text-[clamp(3.3rem,13vw,6.6rem)] uppercase leading-[0.88] tracking-[-0.01em] text-ink"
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
