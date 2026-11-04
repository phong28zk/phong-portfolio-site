import activity from '../../content/github-activity.json'

const CELL = 11
const GAP = 3
const STEP = CELL + GAP
const LEFT = 30
const TOP = 18
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAY_LABELS: Record<number, string> = { 1: 'Mon', 3: 'Wed', 5: 'Fri' }

/** Gold ramps with the count: 1, 2-3, 4-9, 10+. Empty days stay a faint hairline tile. */
function fillFor(count: number | null): { fill: string; opacity: number } {
  if (count === null) return { fill: 'transparent', opacity: 0 }
  if (count === 0) return { fill: 'var(--color-line)', opacity: 0.45 }
  if (count === 1) return { fill: 'var(--color-accent)', opacity: 0.3 }
  if (count <= 3) return { fill: 'var(--color-accent)', opacity: 0.55 }
  if (count <= 9) return { fill: 'var(--color-accent)', opacity: 0.8 }
  return { fill: 'var(--color-accent-hi)', opacity: 1 }
}

/**
 * The last year of GitHub contribution counts as a pit-wall strip. Data is a build-time snapshot
 * (scripts/snapshot-github-activity.mjs): no token, no request at runtime, counts only.
 */
export function ActivityHeatmap() {
  const { weeks, total, from, to, generatedAt, login } = activity
  const width = LEFT + weeks.length * STEP
  const height = TOP + 7 * STEP
  const start = new Date(`${from}T00:00:00Z`)

  const monthLabels = weeks.flatMap((_, w) => {
    const day = new Date(start.getTime() + w * 7 * 86_400_000)
    const prev = new Date(start.getTime() + (w - 1) * 7 * 86_400_000)
    return w === 0 || day.getUTCMonth() !== prev.getUTCMonth() ? [{ w, name: MONTHS[day.getUTCMonth()] }] : []
  })

  return (
    <section aria-label="GitHub activity" className="mx-auto w-full max-w-7xl px-6 pb-16 sm:px-10">
      <div className="border-t border-line/70 pt-6">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <p className="font-mono text-[0.62rem] uppercase tracking-[0.32em] text-accent">Pit wall // github activity</p>
          <p className="font-mono text-xs text-muted">
            {total} contributions, {from} to {to}
          </p>
        </div>

        <div className="overflow-x-auto">
          <svg
            role="img"
            aria-label={`${login} made ${total} GitHub contributions between ${from} and ${to}, shown as a weekly grid.`}
            viewBox={`0 0 ${width} ${height}`}
            className="block h-auto w-full min-w-[640px] max-w-[900px]"
          >
            {monthLabels.map((m) => (
              <text key={m.w} x={LEFT + m.w * STEP} y={10} className="fill-muted font-mono text-[9px]">
                {m.name}
              </text>
            ))}
            {Object.entries(WEEKDAY_LABELS).map(([d, name]) => (
              <text key={name} x={0} y={TOP + Number(d) * STEP + CELL - 1} className="fill-muted font-mono text-[9px]">
                {name}
              </text>
            ))}
            {weeks.map((days, w) =>
              days.map((count, d) => {
                const { fill, opacity } = fillFor(count)
                return count === null ? null : (
                  <rect key={`${w}-${d}`} x={LEFT + w * STEP} y={TOP + d * STEP} width={CELL} height={CELL} rx={1.5} fill={fill} opacity={opacity} />
                )
              }),
            )}
          </svg>
        </div>

        <p className="mt-4 max-w-2xl font-mono text-[0.68rem] leading-relaxed text-muted">
          Counts only what GitHub shows on the profile. Snapshot taken {generatedAt}.
        </p>
      </div>
    </section>
  )
}
