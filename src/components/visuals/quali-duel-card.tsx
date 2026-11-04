const REPO_URL = 'https://github.com/phong28zk/quali-duel'

/**
 * Link card for quali-duel (a public repo): historical F1 qualifying lap comparison. The picture is a drawn pair of
 * lap speed traces, not a screenshot of the app.
 */
export function QualiDuelCard() {
  return (
    <a
      href={REPO_URL}
      target="_blank"
      rel="noreferrer"
      data-cursor
      data-reveal
      className="group mt-8 grid gap-6 border border-line/70 p-8 transition-colors duration-300 hover:border-accent-dim sm:grid-cols-[1.2fr_1fr] sm:p-12"
    >
      <div className="flex flex-col justify-between gap-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">Personal project · F1</p>
          <h3 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-tight text-ink transition-colors duration-200 group-hover:text-accent sm:text-4xl">
            quali-duel
          </h3>
          <p className="mt-4 max-w-md leading-relaxed text-muted">Historical F1 qualifying lap comparison.</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <ul className="flex flex-wrap gap-2">
            {['TanStack Start', 'MUI', 'Cloudflare Workers'].map((s) => (
              <li key={s} className="border border-line px-2.5 py-1 font-mono text-[0.68rem] text-muted">
                {s}
              </li>
            ))}
          </ul>
          <span className="inline-flex items-center gap-2 font-mono text-[0.74rem] uppercase tracking-[0.16em] text-accent">
            View on GitHub
            <span aria-hidden>&rarr;</span>
          </span>
        </div>
      </div>

      <svg aria-hidden viewBox="0 0 320 170" className="h-auto w-full self-center">
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8,150 H312" stroke="var(--color-line)" strokeWidth={1} />
          <path d="M8,30 H312" stroke="var(--color-line)" strokeWidth={1} strokeDasharray="2 6" />
          <path d="M8,40 C40,40 52,128 82,132 C110,136 118,44 150,40 C180,36 196,120 222,126 C250,132 262,50 312,42" stroke="var(--color-accent)" strokeWidth={2.5} />
          <path d="M8,44 C38,44 56,122 86,126 C114,130 122,50 154,46 C184,42 202,112 228,120 C254,128 266,56 312,46" stroke="var(--color-silver)" strokeWidth={2} strokeOpacity={0.7} />
        </g>
      </svg>
    </a>
  )
}
