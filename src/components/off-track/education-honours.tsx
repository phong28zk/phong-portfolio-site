import { education, honours } from '../../content/about'

/** Education and honours, side by side. */
export function EducationHonours() {
  return (
    <div className="grid gap-12 border-t border-line/70 pt-12 md:grid-cols-2 md:gap-16">
      <div data-reveal>
        <p className="font-mono text-[0.7rem] uppercase tracking-[0.24em] text-silver">Education</p>
        <h3 className="mt-4 font-display text-2xl font-bold uppercase tracking-tight text-ink">
          {education.short}
        </h3>
        <p className="mt-1 text-muted">{education.school}</p>
        <p className="mt-4 text-ink">{education.degree}</p>
        <p className="mt-1 font-mono text-xs text-muted">{education.detail}</p>
      </div>

      <div data-reveal>
        <p className="font-mono text-[0.7rem] uppercase tracking-[0.24em] text-silver">Honours</p>
        <ul className="mt-4 space-y-3.5">
          {honours.map((h) => (
            <li key={h} className="flex gap-3 text-ink">
              <span aria-hidden className="mt-2.5 h-1 w-3 shrink-0 bg-papaya" />
              <span>{h}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
