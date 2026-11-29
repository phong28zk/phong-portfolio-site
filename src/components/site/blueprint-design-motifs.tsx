import { Arrow, CL, Dim } from './blueprint-symbols'

/*
 * Design-craft motifs for the blueprint sheets: typography, design-system
 * tokens and UI/code design patterns, drawn in the same monochrome line style
 * as blueprint-symbols.tsx. Each motif sits in its own box starting at 0,0;
 * the box size is recorded in blueprint-motif-catalog.ts.
 */

const signature = { fontFamily: 'var(--font-signature)', fontSize: 96 }

/** "Aa" specimen with ascender, cap-height, x-height, baseline and descender rules. */
export function TypeSpecimen() {
  const rules: [number, string][] = [[14, 'ascender'], [30, 'cap-height'], [62, 'x-height'], [112, 'baseline'], [130, 'descender']]
  return (
    <>
      <text x="6" y="112" style={signature}>Aa</text>
      {rules.map(([y, label]) => (
        <g key={label}>
          <CL d={`M0 ${y}H180`} />
          <text x="186" y={y + 3}>{label}</text>
        </g>
      ))}
      <path d="M150 62V112M146 62H154M146 112H154" />
    </>
  )
}

/** Modular type scale, ratio 1.25, each step set at its own size. */
export function TypeScale() {
  const steps: [string, number][] = [['Display 61', 30], ['H1 49', 24], ['H2 39', 19], ['H3 31', 15], ['Body 16', 11], ['Caption 13', 9]]
  let y = 0
  return (
    <>
      {steps.map(([label, size]) => {
        y += size + 8
        return <text key={label} x="0" y={y} style={{ fontFamily: 'var(--font-signature)', fontSize: size }}>{label}</text>
      })}
      <path d="M200 6V160" />
      <text x="206" y="90">ratio: 1.25</text>
    </>
  )
}

/** Colour token swatches with names and a contrast check. */
export function ColorSwatches() {
  const tokens = ['bg', 'ink', 'accent', 'rb-red', 'line']
  return (
    <>
      {tokens.map((t, i) => (
        <g key={t}>
          <rect x={i * 56} y="0" width="46" height="46" rx="2" />
          {i === 2 && <path d={`M${i * 56} 46L${i * 56 + 46} 0`} />}
          <text x={i * 56} y="62">--{t}</text>
        </g>
      ))}
      <text x="0" y="84">contrast(ink, bg) = 6.27 : 1  AA</text>
    </>
  )
}

/** 4pt spacing scale drawn as squares. */
export function SpacingScale() {
  const sizes = [4, 8, 12, 16, 24, 32, 48]
  let x = 0
  return (
    <>
      {sizes.map((s, i) => {
        const at = x
        x += s + 12
        return (
          <g key={s}>
            <rect x={at} y={48 - s} width={s} height={s} />
            <text x={at} y="64">{i + 1}</text>
          </g>
        )
      })}
      <text x="0" y="80">space: 4pt scale</text>
    </>
  )
}

/** 12-column layout grid with gutter and margin callouts. */
export function LayoutGrid() {
  const cols = Array.from({ length: 12 }, (_, i) => <rect key={i} x={12 + i * 22} y="10" width="16" height="120" />)
  return (
    <>
      <rect width="282" height="140" />
      {cols}
      <Dim x1={12} x2={28} y={156} label="col" />
      <Dim x1={28} x2={34} y={170} label="gutter: 24px" />
      <text x="140" y="190" textAnchor="middle">grid-template-columns: repeat(12, 1fr)</text>
    </>
  )
}

/** Button anatomy: padding, radius and label callouts. */
export function ComponentAnatomy() {
  return (
    <>
      <rect x="40" y="30" width="160" height="48" rx="6" />
      <rect x="64" y="44" width="112" height="20" />
      <text x="120" y="58" textAnchor="middle">Get in touch</text>
      <Dim x1={40} x2={64} y={96} label="px: 24" />
      <path d="M210 30V44M206 30H214M206 44H214" />
      <text x="218" y="40">py: 14</text>
      <path d="M40 36A6 6 0 0 1 46 30M30 20L42 32" />
      <text x="0" y="16">radius: 6</text>
      <text x="40" y="124">{'<Button variant="primary" />'}</text>
    </>
  )
}

/** Easing curve cubic-bezier(.16, 1, .3, 1) with its control handles. */
export function BezierEasing() {
  return (
    <>
      <path d="M10 170H170M10 170V10" />
      <path d="M10 170C35.6 10 58 10 170 10" />
      <path d="M10 170L35.6 10M170 10L58 10" />
      <circle cx="35.6" cy="10" r="3" />
      <circle cx="58" cy="10" r="3" />
      <CL d="M10 10H170V170" />
      <text x="10" y="188">cubic-bezier(.16, 1, .3, 1)</text>
    </>
  )
}

/** Token tiers: primitive -> semantic -> component. */
export function TokenLayers() {
  const tiers = [['primitive', 'blue-600'], ['semantic', 'color.bg'], ['component', 'button.bg']]
  return (
    <>
      {tiers.map(([tier, name], i) => (
        <g key={tier}>
          <rect x={i * 110} y="20" width="86" height="44" rx="3" />
          <text x={i * 110 + 43} y="14" textAnchor="middle">{tier}</text>
          <text x={i * 110 + 43} y="46" textAnchor="middle">{name}</text>
        </g>
      ))}
      <path d="M86 42H110M196 42H220" />
      <Arrow x={110} y={42} />
      <Arrow x={220} y={42} />
      <text x="0" y="90">design tokens: 3 tiers</text>
    </>
  )
}

/** Atomic design rings, atoms at the core. */
export function AtomicDesign() {
  const rings = ['atoms', 'molecules', 'organisms', 'templates', 'pages']
  return (
    <>
      {rings.map((r, i) => (
        <g key={r}>
          <circle cx="100" cy="100" r={18 + i * 20} />
          <text x="100" y={100 - (18 + i * 20) + 12} textAnchor="middle">{r}</text>
        </g>
      ))}
      <CL d="M100 -6V206M-6 100H206" />
    </>
  )
}

/** Kerning pair "AV" with side bearings and the kern value. */
export function KerningPair() {
  return (
    <>
      <text x="10" y="100" style={signature}>AV</text>
      <path d="M10 20V110M150 20V110" />
      <CL d="M80 10V120" />
      <path d="M70 116H90" />
      <text x="80" y="134" textAnchor="middle">kern: -40</text>
    </>
  )
}

/** Observer pattern as a small UML class diagram. */
export function ObserverPattern() {
  const cls = (x: number, name: string, members: string[]) => (
    <g>
      <rect x={x} y="0" width="120" height={30 + members.length * 16} />
      <text x={x + 60} y="18" textAnchor="middle">{name}</text>
      <path d={`M${x} 26H${x + 120}`} />
      {members.map((m, i) => <text key={m} x={x + 8} y={42 + i * 16}>{m}</text>)}
    </g>
  )
  return (
    <>
      {cls(0, 'Subject', ['+subscribe(o)', '+notify()'])}
      {cls(180, '<<Observer>>', ['+update(state)'])}
      <path d="M120 40H180" />
      <Arrow x={180} y={40} />
      <text x="150" y="34" textAnchor="middle">1..*</text>
      <text x="0" y="96">pattern: observer</text>
    </>
  )
}

/** Responsive breakpoint ruler. */
export function Breakpoints() {
  const bps: [string, number][] = [['sm', 640], ['md', 768], ['lg', 1024], ['xl', 1280]]
  return (
    <>
      <path d="M0 24H320" />
      {bps.map(([name, px]) => {
        const x = px / 4
        return (
          <g key={name}>
            <path d={`M${x} 16V32`} />
            <text x={x} y="12" textAnchor="middle">{name}</text>
            <text x={x} y="46" textAnchor="middle">{px}</text>
          </g>
        )
      })}
    </>
  )
}
