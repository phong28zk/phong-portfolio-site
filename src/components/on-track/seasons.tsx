import { seasons } from '../../content/projects'

/** Career experience, as alternating data bands. */
export function Seasons() {
  return (
    <div>
      {seasons.map((s) => (
        <article
          key={s.company}
          data-reveal
          className="grid gap-4 border-t border-line/70 py-8 md:grid-cols-[1fr_1.8fr] md:gap-12"
        >
          <div>
            <h3 className="font-display text-xl font-bold uppercase tracking-tight text-ink">
              {s.company}
            </h3>
            <p className="mt-1 font-mono text-[0.72rem] uppercase tracking-[0.16em] text-papaya">
              {s.role}
            </p>
            <p className="mt-1 font-mono text-xs text-muted">{s.period}</p>
          </div>
          <ul className="space-y-3">
            {s.bullets.map((b) => (
              <li key={b} className="flex gap-3 text-muted">
                <span aria-hidden className="mt-2.5 h-1 w-3 shrink-0 bg-papaya" />
                <span className="leading-relaxed">{b}</span>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  )
}
