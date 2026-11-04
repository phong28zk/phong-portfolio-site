import { openSource } from '../../content/about'
import { ProjectVisual } from '../visuals/project-visual'

/** Featured open-source project (ckforensics) as a single bordered panel. */
export function OpenSource() {
  return (
    <div data-reveal className="border border-line/70 p-8 sm:p-12">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h3 className="font-display text-3xl font-extrabold uppercase tracking-tight text-ink sm:text-4xl">
          {openSource.name}
        </h3>
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">{openSource.role}</p>
      </div>

      <ul className="mt-7 max-w-2xl space-y-3">
        {openSource.bullets.map((b) => (
          <li key={b} className="flex gap-3 text-muted">
            <span aria-hidden className="mt-2.5 h-1 w-3 shrink-0 bg-accent" />
            <span className="leading-relaxed">{b}</span>
          </li>
        ))}
      </ul>

      <div className="mt-9">
        <ProjectVisual id="ckforensics" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-6">
        <ul className="flex flex-wrap gap-2">
          {openSource.stack.map((s) => (
            <li key={s} className="border border-line px-2.5 py-1 font-mono text-[0.68rem] text-muted">
              {s}
            </li>
          ))}
        </ul>
        <a
          href={openSource.href}
          target="_blank"
          rel="noreferrer"
          data-cursor
          className="inline-flex items-center gap-2 font-mono text-[0.74rem] uppercase tracking-[0.16em] text-accent underline-offset-8 transition-colors duration-200 hover:text-accent-hi hover:underline"
        >
          View on GitHub
          <span aria-hidden>&rarr;</span>
        </a>
      </div>
    </div>
  )
}
