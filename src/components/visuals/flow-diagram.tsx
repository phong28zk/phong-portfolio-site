import { useEffect, useId, useMemo, useRef } from 'react'
import { useReducedMotion } from '../../lib/use-reduced-motion'
import type { FlowDiagramData } from '../../content/work-visuals'

const NODE_W = 190
const NODE_H = 64
const COL_STEP = 240
const ROW_STEP = 136
const PAD_X = 10
const PAD_Y = 26
const VIEW_W = PAD_X * 2 + COL_STEP * 3 + NODE_W // four columns wide
/** One packet's full trip, in seconds; each edge starts a little after the previous one so the flow reads in order. */
const CYCLE = 5
const EDGE_DELAY = 0.7

type Placed = { id: string; x: number; y: number }

function place(data: FlowDiagramData) {
  const nodes = data.nodes.map((n) => ({ ...n, x: PAD_X + n.col * COL_STEP, y: PAD_Y + n.row * ROW_STEP }))
  const byId = new Map<string, Placed>(nodes.map((n) => [n.id, n]))
  const edges = data.edges.map((e) => {
    const a = byId.get(e.from)!
    const b = byId.get(e.to)!
    // Same column: straight down or up. Otherwise leave and enter on the facing sides, with an elbow if the rows differ.
    let d: string
    let labelAt: { x: number; y: number }
    if (a.x === b.x) {
      const down = b.y > a.y
      const x = a.x + NODE_W / 2
      const y1 = down ? a.y + NODE_H : a.y
      const y2 = down ? b.y : b.y + NODE_H
      d = `M${x},${y1} V${y2}`
      labelAt = { x: x + 8, y: (y1 + y2) / 2 + 4 }
    } else {
      const right = b.x > a.x
      const x1 = right ? a.x + NODE_W : a.x
      const x2 = right ? b.x : b.x + NODE_W
      const y1 = a.y + NODE_H / 2
      const y2 = b.y + NODE_H / 2
      const mid = (x1 + x2) / 2
      d = y1 === y2 ? `M${x1},${y1} H${x2}` : `M${x1},${y1} H${mid} V${y2} H${x2}`
      labelAt = { x: mid, y: y1 - 8 }
    }
    return { ...e, d, labelAt }
  })
  const height = PAD_Y * 2 + Math.max(...data.nodes.map((n) => n.row)) * ROW_STEP + NODE_H
  return { nodes, edges, height }
}

/**
 * A small architecture diagram drawn from data: boxes, elbow arrows and packets that travel along the arrows.
 * The packets are declarative SVG motion (no script per frame), paused while the diagram is off screen and left out under
 * reduced motion. The picture has a text alternative in <title>/<desc>, and every label is real text.
 */
export function FlowDiagram({ data }: { data: FlowDiagramData }) {
  const uid = useId()
  const svgRef = useRef<SVGSVGElement>(null)
  const reduced = useReducedMotion()
  const { nodes, edges, height } = useMemo(() => place(data), [data])
  const labelOf = (id: string) => data.nodes.find((n) => n.id === id)!.label
  const description =
    `Boxes: ${data.nodes.map((n) => `${n.label} (${n.sub.join(' ')})`).join('; ')}. ` +
    `Arrows: ${data.edges.map((e) => `${labelOf(e.from)} to ${labelOf(e.to)}`).join('; ')}.`

  useEffect(() => {
    const svg = svgRef.current
    if (!svg || reduced || typeof svg.pauseAnimations !== 'function') return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) svg.unpauseAnimations()
      else svg.pauseAnimations()
    })
    observer.observe(svg)
    return () => observer.disconnect()
  }, [reduced])

  return (
    <div className="overflow-x-auto">
      <svg
        ref={svgRef}
        role="img"
        aria-labelledby={`${uid}-t ${uid}-d`}
        viewBox={`0 0 ${VIEW_W} ${height}`}
        className="mx-auto block h-auto w-full min-w-[640px] max-w-[980px]"
      >
        <title id={`${uid}-t`}>{data.title}</title>
        <desc id={`${uid}-d`}>{description}</desc>
        <defs>
          <marker id={`${uid}-arrow`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,1 L9,5 L0,9 Z" fill="var(--color-accent-dim)" />
          </marker>
        </defs>

        {edges.map((e) => (
          <path key={`${e.from}-${e.to}`} d={e.d} fill="none" stroke="var(--color-accent-dim)" strokeWidth={1.5} markerEnd={`url(#${uid}-arrow)`} />
        ))}

        {edges.map(
          (e) =>
            e.label && (
              <text key={`l-${e.from}-${e.to}`} x={e.labelAt.x} y={e.labelAt.y} textAnchor="middle" className="fill-silver font-mono text-[11px]">
                {e.label}
              </text>
            ),
        )}

        {nodes.map((n) => (
          <g key={n.id}>
            <rect x={n.x} y={n.y} width={NODE_W} height={NODE_H} rx={3} fill="var(--color-bg-2)" stroke="var(--color-line)" strokeWidth={1.2} />
            <rect x={n.x} y={n.y} width={3} height={NODE_H} fill="var(--color-accent)" />
            <text x={n.x + 16} y={n.y + 25} className="fill-ink font-mono text-[13px] font-semibold">
              {n.label}
            </text>
            {n.sub.map((line, i) => (
              <text key={line} x={n.x + 16} y={n.y + 42 + i * 13} className="fill-muted font-mono text-[10.5px]">
                {line}
              </text>
            ))}
          </g>
        ))}

        {!reduced &&
          edges.map((e, i) => (
            <circle key={`p-${e.from}-${e.to}`} r={4.5} fill="var(--color-accent-hi)" opacity={0}>
              <animateMotion
                dur={`${CYCLE}s`}
                begin={`${i * EDGE_DELAY}s`}
                repeatCount="indefinite"
                path={e.d}
                keyPoints="0;1;1"
                keyTimes="0;0.3;1"
                calcMode="linear"
              />
              <animate
                attributeName="opacity"
                dur={`${CYCLE}s`}
                begin={`${i * EDGE_DELAY}s`}
                repeatCount="indefinite"
                values="0;1;1;0;0"
                keyTimes="0;0.02;0.28;0.3;1"
              />
            </circle>
          ))}
      </svg>
    </div>
  )
}
