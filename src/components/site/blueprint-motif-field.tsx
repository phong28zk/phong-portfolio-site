import type { ComponentType } from 'react'
import * as Code from './blueprint-symbols'
import * as Craft from './blueprint-design-motifs'
import * as M3 from './blueprint-component-motifs'

/*
 * A field of blueprint motifs scattered over a jittered grid, some upright
 * and some gently tilted. Placement is seeded from a string, so
 * server and client render the same sheet and each route gets its own layout.
 */

/** Motif plus its drawing box (x, y, w, h) in its own units. */
type Motif = [ComponentType, number, number, number, number]

const MOTIFS: Motif[] = [
  [Code.AgentLoop, 0, 0, 264, 180],
  [Code.ReactAtom, -80, -76, 160, 152],
  [Code.McpHub, -200, -84, 400, 196],
  [Code.Terminal, 0, 0, 240, 130],
  [Code.GitGraph, 0, 0, 260, 124],
  [Code.TokenRuler, 0, 0, 300, 28],
  [Code.TsMark, -8, -8, 80, 80],
  [Code.NextMark, -8, -8, 80, 80],
  [Code.ViteMark, 0, -6, 64, 72],
  [Code.TailwindMark, -6, 0, 76, 64],
  [Code.NodeMark, -8, -8, 80, 80],
  [Craft.TypeSpecimen, 0, 0, 250, 140],
  [Craft.TypeScale, 0, 0, 270, 170],
  [Craft.ColorSwatches, 0, 0, 270, 90],
  [Craft.SpacingScale, 0, 0, 250, 84],
  [Craft.LayoutGrid, 0, 0, 282, 194],
  [Craft.ComponentAnatomy, 0, 0, 240, 130],
  [Craft.BezierEasing, 0, 0, 180, 192],
  [Craft.TokenLayers, 0, 0, 306, 94],
  [Craft.AtomicDesign, -6, -6, 212, 212],
  [Craft.KerningPair, 0, 0, 160, 138],
  [Craft.ObserverPattern, 0, 0, 300, 100],
  [Craft.Breakpoints, 0, 0, 330, 50],
  [M3.FabSpec, 0, 0, 190, 136],
  [M3.SwitchSpec, 0, 0, 180, 72],
  [M3.ChipSet, 0, 0, 256, 56],
  [M3.CardSpec, 0, 0, 180, 222],
  [M3.SliderSpec, 0, 0, 200, 74],
  [M3.TextFieldSpec, 0, -4, 220, 104],
  [M3.SelectionControls, -11, -11, 201, 61],
  [M3.NavigationBarSpec, 0, 0, 280, 104],
  [M3.SnackbarSpec, 0, 0, 260, 72],
  [M3.SegmentedButtonSpec, 0, 0, 240, 64],
  [M3.TopAppBarSpec, 0, 0, 300, 88],
]

/** Mostly upright; the rest lean a little (never past 10 degrees). */
const ANGLES = [0, 0, -5, 5, -10, 10]

/** Small deterministic PRNG (mulberry32) seeded by a string hash. */
function seeded(seed: string) {
  let a = [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface FieldProps {
  seed: string
  /** viewBox size; the svg covers its box (slice), so keep it near the box aspect. */
  width: number
  height: number
  cols: number
  rows: number
  /** Skip cells whose centre falls inside this vertical band [top, bottom] (viewBox units). */
  skipBand?: [number, number]
  /** Share of a cell a motif may fill (default 0.75); higher packs the sheet tighter. */
  fill?: number
  className?: string
}

export function BlueprintMotifField({ seed, width, height, cols, rows, skipBand, fill = 0.75, className }: FieldProps) {
  const rand = seeded(seed)
  // Shuffle once so neighbouring cells rarely repeat a motif.
  const order = MOTIFS.map((m) => [rand(), m] as const).sort((p, q) => p[0] - q[0]).map(([, m]) => m)
  const cw = width / cols
  const ch = height / rows
  const placed = []

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = (c + 0.5 + (rand() - 0.5) * 0.25) * cw
      const cy = (r + 0.5 + (rand() - 0.5) * 0.25) * ch
      const angle = ANGLES[Math.floor(rand() * ANGLES.length)]
      if (skipBand && cy > skipBand[0] && cy < skipBand[1]) continue
      const [Motif, x, y, w, h] = order[placed.length % order.length]
      // Fit the rotated bounding box inside `fill` of the cell.
      const rad = (angle * Math.PI) / 180
      const bw = Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad))
      const bh = Math.abs(w * Math.sin(rad)) + Math.abs(h * Math.cos(rad))
      const s = Math.min((cw * fill) / bw, (ch * fill) / bh, 1.3)
      placed.push(
        <g
          key={`${r}-${c}`}
          transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${angle}) scale(${s.toFixed(3)}) translate(${-(x + w / 2)} ${-(y + h / 2)})`}
        >
          <Motif />
        </g>,
      )
    }
  }

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid slice"
      className={`bp-sheet ${className ?? ''}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {placed}
    </svg>
  )
}
