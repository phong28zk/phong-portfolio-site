import { skillPackLedger } from '../../content/work-visuals'

/**
 * "Ran / not run" strip for the skill packs: what was actually executed and measured, and what was not, with the
 * pack's own numbers. Showing the unmeasured part is deliberate (see PRODUCT.md, telemetry honesty).
 */
export function HonestyLedger() {
  const { pack, ran, notRun } = skillPackLedger
  return (
    <section aria-label={`What was run and not run in ${pack}`} className="border border-line/70">
      <div className="flex items-baseline justify-between gap-4 border-b border-line/70 px-5 py-3">
        <p className="font-mono text-[0.68rem] uppercase tracking-[0.24em] text-accent">Ran / not run</p>
        <p className="font-mono text-[0.68rem] text-muted">{pack}</p>
      </div>

      <div className="grid md:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5 p-5">
          <p className="font-mono text-[0.62rem] uppercase tracking-[0.24em] text-silver">Ran</p>
          {ran.map((item) => (
            <div key={item.label}>
              <p className="flex items-baseline gap-3">
                <span className="font-mono text-3xl font-semibold leading-none text-ink">
                  {item.value}
                  {item.of && <span className="text-muted"> / {item.of}</span>}
                </span>
                <span className="text-sm leading-snug text-muted">{item.label}</span>
              </p>
              {item.of && (
                <div aria-hidden className="mt-2 h-1.5 w-full bg-line/50">
                  <div className={`h-full ${item.bad ? 'bg-rb-red' : 'bg-accent'}`} style={{ width: `${(item.value / item.of) * 100}%` }} />
                </div>
              )}
              <p className="mt-1.5 font-mono text-[0.68rem] text-muted">{item.note}</p>
            </div>
          ))}
        </div>

        <div className="space-y-5 border-t border-line/70 bg-bg-2/60 p-5 md:border-l md:border-t-0">
          <p className="font-mono text-[0.62rem] uppercase tracking-[0.24em] text-silver">Not run</p>
          {notRun.map((item) => (
            <div key={item.label}>
              <p className="text-sm font-semibold text-ink">{item.label}</p>
              <p className="mt-1 text-sm leading-snug text-muted">{item.note}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
