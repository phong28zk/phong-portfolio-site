import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { careerSectors } from '../../content/work-visuals'

// One circuit drawn in three consecutive pieces, oldest first: the sectors are the three jobs.
const SECTOR_PATHS = [
  'M50,190 C50,120 100,70 180,70 L330,70 C380,70 410,100 420,130',
  'M420,130 C430,165 470,195 530,195 L620,195 C690,195 720,160 720,120',
  'M720,120 C720,80 750,50 800,50 L870,50 C920,50 925,110 905,150',
]
// Where each sector's label sits (left edge of the text) and where its start marker is.
const LABELS = [
  { x: 60, y: 232 },
  { x: 440, y: 232 },
  { x: 616, y: 28 },
]
const MARKERS = [
  { x: 50, y: 190 },
  { x: 420, y: 130 },
  { x: 720, y: 120 },
]
const FINISH = { x: 905, y: 150 }

/**
 * The career as a race circuit: three sectors, one per employer, the line drawn sector by sector as the map enters
 * view (only the stroke animates). Static under reduced motion. The facts are real text and repeated in the label.
 */
export function CareerTrackMap() {
  const svgRef = useRef<SVGSVGElement>(null)

  useLayoutEffect(() => {
    const svg = svgRef.current
    if (!svg || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const paths = Array.from(svg.querySelectorAll<SVGPathElement>('[data-sector-path]'))
    const labels = Array.from(svg.querySelectorAll<SVGGElement>('[data-sector-label]'))
    const markers = Array.from(svg.querySelectorAll<SVGElement>('[data-sector-marker]'))
    const finish = svg.querySelector<SVGElement>('[data-finish]')

    const lengths = paths.map((p) => p.getTotalLength())
    paths.forEach((p, i) => gsap.set(p, { strokeDasharray: lengths[i], strokeDashoffset: lengths[i] }))
    gsap.set([...labels, ...markers, finish], { autoAlpha: 0 })

    const total = lengths.reduce((a, b) => a + b, 0)
    const tl = gsap.timeline({ paused: true })
    paths.forEach((p, i) => {
      const duration = 2.6 * (lengths[i] / total)
      tl.to([markers[i], labels[i]], { autoAlpha: 1, duration: 0.3 })
        .to(p, { strokeDashoffset: 0, duration, ease: 'none' }, '<0.1')
    })
    tl.to(finish, { autoAlpha: 1, duration: 0.3 })

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        tl.play()
      },
      { threshold: 0.4 },
    )
    observer.observe(svg)

    return () => {
      observer.disconnect()
      tl.kill()
      gsap.set([...paths, ...labels, ...markers, finish], { clearProps: 'all' })
    }
  }, [])

  const summary = careerSectors.map((s) => `${s.label} ${s.company}, ${s.period}`).join('; ')

  return (
    <div className="mb-10 overflow-x-auto">
      <svg
        ref={svgRef}
        role="img"
        aria-label={`Career circuit, three sectors: ${summary}.`}
        viewBox="0 0 960 250"
        className="mx-auto block h-auto w-full min-w-[640px] max-w-[980px]"
      >
        {/* the road */}
        {SECTOR_PATHS.map((d) => (
          <path key={d} d={d} fill="none" stroke="var(--color-line)" strokeOpacity={0.55} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {/* the driven line */}
        {SECTOR_PATHS.map((d) => (
          <path key={`line-${d}`} data-sector-path d={d} fill="none" stroke="var(--color-accent)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        ))}

        {MARKERS.map((m, i) => (
          <circle key={i} data-sector-marker cx={m.x} cy={m.y} r={7} fill="var(--color-bg)" stroke="var(--color-accent-hi)" strokeWidth={2.5} />
        ))}
        <g data-finish>
          <circle cx={FINISH.x} cy={FINISH.y} r={7} fill="var(--color-accent-hi)" />
        </g>

        {careerSectors.map((s, i) => (
          <g key={s.id} data-sector-label transform={`translate(${LABELS[i].x} ${LABELS[i].y})`}>
            <text className="fill-accent font-mono text-[11px] font-semibold tracking-[0.18em]">{s.label}</text>
            <text y={17} className="fill-ink font-display text-[15px] font-bold uppercase">
              {s.company}
            </text>
            <text y={33} className="fill-muted font-mono text-[11px]">
              {s.period}
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}
