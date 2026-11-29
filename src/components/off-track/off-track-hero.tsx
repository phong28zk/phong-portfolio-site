/** OFF TRACK hero (dark): oversized title and a line about the human side. */
export function OffTrackHero() {
  return (
    <header className="relative mx-auto max-w-7xl px-6 pt-10 pb-16 sm:px-10">
      <p data-reveal className="font-mono text-xs uppercase tracking-[0.3em] text-accent">
        Off Track // the human side
      </p>
      <h1
        data-reveal
        className="mt-4 font-signature text-[clamp(3.3rem,13vw,6.6rem)] uppercase leading-[0.88] tracking-[-0.01em] text-ink"
      >
        Off Track
      </h1>
      <p data-reveal className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
        Away from the product list: who is building, the open-source work, and where the engineering
        started.
      </p>
    </header>
  )
}
