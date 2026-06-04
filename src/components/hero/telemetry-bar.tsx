import { telemetry } from '../../content/driver'
import { CountUp } from './count-up'

/** Pit-wall readout: count-up figures with engineering labels, hairline-separated. */
export function TelemetryBar() {
  return (
    <div
      data-reveal
      className="border-t border-line/70 pt-5"
      aria-label="Career telemetry"
    >
      <p className="mb-4 font-mono text-[0.62rem] uppercase tracking-[0.32em] text-papaya">
        Telemetry // session 2024&ndash;26
      </p>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3 lg:flex lg:items-end lg:justify-between lg:gap-0">
        {telemetry.map((stat, i) => (
          <div
            key={stat.id}
            className="lg:flex-1 lg:border-l lg:border-line/60 lg:pl-5 lg:first:border-l-0 lg:first:pl-0"
          >
            <dt className="sr-only">{stat.label}</dt>
            <dd className="font-mono text-4xl font-semibold leading-none tracking-tight text-ink sm:text-5xl">
              <CountUp
                value={stat.value}
                prefix={stat.prefix}
                suffix={stat.suffix}
                delay={0.35 + i * 0.12}
              />
            </dd>
            <p className="mt-2 font-mono text-[0.66rem] uppercase tracking-[0.18em] text-muted">
              {stat.label}
            </p>
          </div>
        ))}
      </dl>
    </div>
  )
}
