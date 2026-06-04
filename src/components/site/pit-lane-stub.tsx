import { Link } from '@tanstack/react-router'

/** Placeholder for routes still being built. Keeps nav links live, never dead. */
export function PitLaneStub({
  code,
  title,
  blurb,
  children,
}: {
  code: string
  title: string
  blurb: string
  children?: React.ReactNode
}) {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-bg px-6 text-center">
      <div aria-hidden className="bg-telemetry-grid pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,#000,transparent_70%)]" />
      <div className="relative z-[2] flex flex-col items-center">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-papaya">{code}</p>
        <h1 className="mt-4 font-display text-[clamp(2.5rem,7vw,5rem)] font-extrabold uppercase tracking-[-0.03em] text-ink">
          {title}
        </h1>
        <p className="mt-5 max-w-md text-balance text-muted">{blurb}</p>
        {children}
        <p className="mt-8 font-mono text-[0.68rem] uppercase tracking-[0.24em] text-silver">
          In development // building
        </p>
        <Link
          to="/"
          data-cursor
          className="mt-9 border border-line px-6 py-3 font-mono text-[0.72rem] uppercase tracking-[0.18em] text-ink transition-colors duration-300 hover:border-papaya hover:text-papaya"
        >
          Back home
        </Link>
      </div>
    </main>
  )
}
