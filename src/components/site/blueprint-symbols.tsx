import type { CSSProperties, ReactNode } from 'react'
import type { BlueprintClusterId } from '../../content/blueprint-sheets'

/*
 * Blueprint symbol library: framework marks, agent diagrams and code-labelled
 * dimensions drawn as monochrome line art with construction lines.
 * Strokes use currentColor; draw-on motion lives in styles.css (.bp-sheet).
 * Every motif is authored around its own origin and placed by <G>.
 */

/** Group with a draw-on stagger delay (seconds) and a placement transform. */
function G({ d = 0, t, children }: { d?: number; t?: string; children: ReactNode }) {
  return (
    <g transform={t} style={{ '--d': `${d}s` } as CSSProperties}>
      {children}
    </g>
  )
}

/** Dash-dot centre / construction line (fades in rather than drawing on). */
export const CL = ({ d }: { d: string }) => <path className="bp-cl" d={d} />

/** Small open arrowhead at a point, rotated by `r` degrees. */
export const Arrow = ({ x, y, r = 0 }: { x: number; y: number; r?: number }) => (
  <path d="M-6 -3L0 0L-6 3" transform={`translate(${x} ${y}) rotate(${r})`} />
)

/** Horizontal dimension line with end ticks and a code label. */
export function Dim({ x1, x2, y, label }: { x1: number; x2: number; y: number; label: string }) {
  return (
    <>
      <path d={`M${x1} ${y}H${x2}M${x1} ${y - 4}v8M${x2} ${y - 4}v8`} />
      <text x={(x1 + x2) / 2} y={y - 6} textAnchor="middle">
        {label}
      </text>
    </>
  )
}

/* ---- Framework marks (outline only, small, unmodified shapes) ---- */

/** React atom, centred on the origin: three orbits, construction circle, 60deg callout. */
export function ReactAtom() {
  return (
    <>
      <ellipse rx="56" ry="21" />
      <ellipse rx="56" ry="21" transform="rotate(60)" />
      <ellipse rx="56" ry="21" transform="rotate(120)" />
      <circle r="6" />
      <circle className="bp-cl" r="66" />
      <CL d="M-80 0H80M0 -76V76" />
      <path d="M42 0A42 42 0 0 1 21 36.4M0 0L33 57" />
      <text x="48" y="56">rotate: 60deg</text>
    </>
  )
}

export function TsMark() {
  return (
    <>
      <rect width="64" height="64" />
      <text x="58" y="56" textAnchor="end" className="bp-big">TS</text>
      <CL d="M-8 -8L72 72" />
    </>
  )
}

export function NextMark() {
  return (
    <>
      <circle cx="32" cy="32" r="30" />
      <path d="M22 44V20L43 44M43 20V34" />
      <CL d="M32 -8V72M-8 32H72" />
    </>
  )
}

export function ViteMark() {
  return (
    <>
      <path d="M4 6L32 58L60 6" />
      <path d="M44 4L24 34H36L30 56L48 24H36Z" />
      <CL d="M32 -6V66" />
    </>
  )
}

export function TailwindMark() {
  return (
    <>
      <path d="M4 24C12 8 24 8 32 20S52 32 60 16" />
      <path d="M4 46C12 30 24 30 32 42S52 54 60 38" />
      <CL d="M-6 32H70" />
    </>
  )
}

export function NodeMark() {
  return (
    <>
      <path d="M32 2L58 17V47L32 62L6 47V17Z" />
      <text x="32" y="36" textAnchor="middle">node</text>
      <CL d="M32 -8V72M-8 32H72" />
    </>
  )
}

/* ---- Agent and tooling diagrams ---- */

/** plan -> tool_call -> observe -> reflect, with a magnifier detail on the model. */
export function AgentLoop() {
  const box = (x: number, y: number, label: string) => (
    <>
      <rect x={x} y={y} width="84" height="30" rx="3" />
      <text x={x + 42} y={y + 19} textAnchor="middle">{label}</text>
    </>
  )
  return (
    <>
      {box(0, 0, 'plan')}
      {box(180, 0, 'tool_call')}
      {box(180, 120, 'observe')}
      {box(0, 120, 'reflect')}
      <path d="M84 15H180M222 30V120M180 135H84M42 120V30" />
      <Arrow x={180} y={15} />
      <Arrow x={222} y={120} r={90} />
      <Arrow x={84} y={135} r={180} />
      <Arrow x={42} y={30} r={-90} />
      <circle cx="132" cy="75" r="26" />
      <circle cx="132" cy="75" r="18" />
      <path d="M151 94L166 109" />
      <text x="132" y="78" textAnchor="middle">LLM</text>
      <CL d="M132 40V110M97 75H167" />
      <Dim x1={0} x2={264} y={172} label="max_turns: 12" />
    </>
  )
}

/** client <-> server hub with the active tool boxed twice. */
export function McpHub() {
  const node = (x: number, y: number, label: string, active = false) => (
    <>
      <rect x={x - 46} y={y - 14} width="92" height="28" rx="3" />
      {active && <rect x={x - 42} y={y - 10} width="84" height="20" rx="2" />}
      <text x={x} y={y + 3} textAnchor="middle">{label}</text>
    </>
  )
  return (
    <>
      <circle r="32" />
      <circle r="24" />
      <text y="3" textAnchor="middle">mcp</text>
      <path d="M-26 -16L-104 -56M26 -16L104 -56M-26 16L-104 56M26 16L104 56" />
      {node(-150, -70, 'client')}
      {node(150, -70, 'server')}
      {node(-150, 70, 'tools/list')}
      {node(150, 70, 'send(mail)', true)}
      <CL d="M-200 0H200M0 -48V48" />
      <text y="108" textAnchor="middle">{'client <-> server: tools/list'}</text>
    </>
  )
}

export function Terminal() {
  const lines = ['$ claude -p "ship it"', '> plan: 3 steps', '> tool_call: edit(file)', '> tests: pass', '$ _']
  return (
    <>
      <rect width="240" height="130" rx="4" />
      <path d="M0 20H240" />
      <circle cx="12" cy="10" r="3" />
      <circle cx="24" cy="10" r="3" />
      <circle cx="36" cy="10" r="3" />
      {lines.map((l, i) => (
        <text key={l} x="12" y={40 + i * 16}>{l}</text>
      ))}
    </>
  )
}

export function GitGraph() {
  return (
    <>
      <path d="M0 100H260M10 100C30 100 30 20 50 20H110M70 100C90 100 90 56 110 56H170C190 56 190 100 190 100" />
      {[10, 70, 130, 190, 250].map((x) => <circle key={x} cx={x} cy="100" r="4" />)}
      {[50, 110].map((x) => <circle key={x} cx={x} cy="20" r="4" />)}
      {[110, 170].map((x) => <circle key={x} cx={x} cy="56" r="4" />)}
      <text x="0" y="122">git log --graph</text>
      <text x="120" y="16">feat/blueprint</text>
      <CL d="M130 0V112" />
    </>
  )
}

export function TokenRuler() {
  const ticks = Array.from({ length: 31 }, (_, i) => `M${i * 10} 14v${i % 5 === 0 ? 12 : 6}`).join('')
  return (
    <>
      <path d={`M0 14H300${ticks}`} />
      <text x="0" y="8">0</text>
      <text x="150" y="8" textAnchor="middle">context: 200k</text>
      <text x="300" y="8" textAnchor="end">200k</text>
    </>
  )
}

/* ---- Clusters: one composed sheet per route (viewBox 560 x 400) ---- */

const logoCell = (label: string) => <text x="32" y="82" textAnchor="middle">{label}</text>

function ClusterBody({ id }: { id: BlueprintClusterId }) {
  switch (id) {
    case 'home':
      return (
        <>
          <G d={0.1} t="translate(10 20)"><AgentLoop /></G>
          <G d={0.5} t="translate(440 300)"><ReactAtom /></G>
          <G d={0.8}>
            <text x="10" y="300">{'useEffect(() => draw(), [route])'}</text>
            <Dim x1={300} x2={540} y={392} label="gap: clamp(1rem, 4vw, 3rem)" />
          </G>
        </>
      )
    case 'on-track':
      return (
        <>
          <G d={0.1} t="translate(10 40)"><GitGraph /></G>
          <G d={0.5} t="translate(330 30)"><NextMark />{logoCell('next')}</G>
          <G d={0.7} t="translate(430 30)"><TsMark />{logoCell('ts')}</G>
          <G d={0.9}>
            <Dim x1={330} x2={494} y={130} label="display: flex" />
            <text x="10" y="220">{'// O(n log n)'}</text>
          </G>
        </>
      )
    case 'off-track':
      return (
        <>
          <G d={0.1} t="translate(10 20) scale(1.4)"><Terminal /></G>
          <G d={0.6} t="translate(10 280) scale(1.5)"><TokenRuler /></G>
          <G d={0.9}><text x="10" y="380">{'max_tokens: 4096'}</text></G>
        </>
      )
    case 'garage':
      return (
        <>
          <G d={0.1}><CL d="M20 72H540M20 242H540" /></G>
          <G d={0.2} t="translate(92 72)"><ReactAtom /></G>
          <G d={0.4} t="translate(260 40)"><TsMark />{logoCell('ts')}</G>
          <G d={0.6} t="translate(440 40)"><NextMark />{logoCell('next')}</G>
          <G d={0.8} t="translate(60 210)"><ViteMark />{logoCell('vite')}</G>
          <G d={1} t="translate(260 210)"><TailwindMark />{logoCell('tailwind')}</G>
          <G d={1.2} t="translate(440 210)"><NodeMark />{logoCell('node')}</G>
          <G d={1.4}>
            <Dim x1={60} x2={504} y={350} label="grid: repeat(3, 1fr)" />
            <text x="10" y="390">{'stack.length === 6'}</text>
          </G>
        </>
      )
    case 'contact':
      return (
        <G d={0.1} t="translate(280 190)"><McpHub /></G>
      )
  }
}

/**
 * One drafted sheet cluster. Strokes draw on once on mount (see .bp-sheet in
 * styles.css), then stay still. Reusable by the menu panel.
 */
export function BlueprintCluster({ id, className }: { id: BlueprintClusterId; className?: string }) {
  return (
    <svg
      viewBox="0 0 560 400"
      className={`bp-sheet ${className ?? ''}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <ClusterBody id={id} />
    </svg>
  )
}
