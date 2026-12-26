// Named without "page-peel": ad blockers block that path as a peel-ad format, and the whole client then fails to load.
/**
 * Pure geometry for a page peeled from the bottom-right corner. Everything lives in the sheet's local pixel space
 * (origin top-left, y down). The fold is the line n·x = d with n pointing toward the bottom-right corner; the part of
 * the sheet with n·x > d is "peeled" and is drawn mirrored across the fold, so it lands folded over onto the page
 * the way real paper does.
 */

type Vec = { x: number; y: number }

const START_ANGLE_DEG = 40
const END_ANGLE_DEG = 30
/** Fraction of the min side the fold travels past the origin so the last sliver is fully peeled. */
const OVERSHOOT = 0.15
/** The peeled sheet fades and drifts away over the last part of the peel. */
const DRIFT_START = 0.7
const DRIFT_FRACTION_OF_W = 0.08

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const px = (v: number) => `${v.toFixed(2)}px`
const EMPTY_CLIP = 'polygon(0 0,0 0,0 0)'

/**
 * The rectangle [0,W]x[0,H] clipped to one side of the fold (Sutherland-Hodgman over its 4 edges), as a CSS polygon.
 * 'below' keeps n·x <= d (the page still lying flat), 'above' keeps n·x >= d (the part being peeled).
 */
export function clipHalfPlane(W: number, H: number, n: Vec, d: number, keep: 'below' | 'above'): string {
  const sign = keep === 'above' ? 1 : -1
  const side = (v: Vec) => sign * (n.x * v.x + n.y * v.y - d)
  const rect: Vec[] = [
    { x: 0, y: 0 },
    { x: W, y: 0 },
    { x: W, y: H },
    { x: 0, y: H },
  ]
  const out: Vec[] = []
  for (let i = 0; i < rect.length; i++) {
    const a = rect[i]
    const b = rect[(i + 1) % rect.length]
    const sa = side(a)
    const sb = side(b)
    if (sa >= 0) out.push(a)
    // the edge crosses the fold: add the intersection point
    if (sa >= 0 !== sb >= 0) {
      const t = sa / (sa - sb)
      out.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) })
    }
  }
  if (out.length < 3) return EMPTY_CLIP
  // a sliver with no area (fold touching only a corner) counts as empty
  let area = 0
  for (let i = 0; i < out.length; i++) {
    const a = out[i]
    const b = out[(i + 1) % out.length]
    area += a.x * b.y - b.x * a.y
  }
  if (Math.abs(area) < 0.5) return EMPTY_CLIP
  return `polygon(${out.map((v) => `${px(v.x)} ${px(v.y)}`).join(',')})`
}

/** Reflection across the fold line as a CSS matrix: R = I - 2nnᵀ, translation t = 2dn. */
export function reflectionMatrix(n: Vec, d: number): string {
  const m = (v: number) => v.toFixed(5)
  return `matrix(${m(1 - 2 * n.x * n.x)},${m(-2 * n.x * n.y)},${m(-2 * n.x * n.y)},${m(1 - 2 * n.y * n.y)},${m(2 * d * n.x)},${m(2 * d * n.y)})`
}

export type PeelFrame = {
  frontClip: string
  flapClip: string
  /** Transform for the flap: drift translate (late in the peel) followed by the fold reflection. */
  flapTransform: string
  /** CSS gradient angle whose direction equals the fold normal (CSS 0deg is up, 90deg is right). */
  angleDeg: number
  /** Position of the fold along that gradient, in px from the gradient start. */
  foldS: number
  /** Gradient line length across the sheet for that angle. */
  L: number
  /** 1 while the flap is fully visible, falling to 0 as it drifts away. */
  flapOpacity: number
}

/** Everything the DOM needs for peel progress p in [0,1] on a W x H sheet. */
export function peelFrame(W: number, H: number, p: number): PeelFrame {
  const a = (lerp(START_ANGLE_DEG, END_ANGLE_DEG, p) * Math.PI) / 180
  const n = { x: Math.cos(a), y: Math.sin(a) }
  // d runs from the far corner (nothing peeled) to just past the origin (everything peeled)
  const dStart = n.x * W + n.y * H
  const dEnd = -OVERSHOOT * Math.min(W, H)
  const d = lerp(dStart, dEnd, p)

  const L = Math.abs(W * n.x) + Math.abs(H * n.y)
  const foldS = d - (n.x * W) / 2 - (n.y * H) / 2 + L / 2

  const drift = Math.min(1, Math.max(0, (p - DRIFT_START) / (1 - DRIFT_START)))
  const shift = -DRIFT_FRACTION_OF_W * W * drift

  return {
    frontClip: clipHalfPlane(W, H, n, d, 'below'),
    flapClip: clipHalfPlane(W, H, n, d, 'above'),
    flapTransform: `translate(${px(shift)},${px(shift)}) ${reflectionMatrix(n, d)}`,
    angleDeg: (Math.atan2(n.x, -n.y) * 180) / Math.PI,
    foldS,
    L,
    flapOpacity: 1 - drift,
  }
}
