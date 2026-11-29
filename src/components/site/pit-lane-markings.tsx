import type { GroundPolygon, PitLaneMarkings } from './rb22-transition-scene'

/*
 * Pit lane painted under the transition car: a faint concrete floor with slab
 * joints, white lane edges, a dashed fast-lane line and the yellow pit box with
 * a corner at each wheel. Every shape is a ground polygon projected by the 3D
 * scene's own camera (`pitLaneMarkings`) at the tyres' contact height, so the
 * stripes foreshorten like paint and the car stands on them. The box is sized
 * and placed like the car canvas at rest (the car stops 8vh below centre).
 * Every layer carries `data-lane` and fades in whole with the panel.
 */

const VIEW_W = 1000
const VIEW_H = 500 // the canvas is 2:1

const toPath = (polygons: GroundPolygon[]) =>
  polygons
    .map((poly) => poly.map((p, i) => `${i ? 'L' : 'M'}${(p.x * VIEW_W).toFixed(1)} ${(p.y * VIEW_H).toFixed(1)}`).join('') + 'Z')
    .join('')

export function PitLaneMarkingsLayer({ markings }: { markings: PitLaneMarkings | null }) {
  if (!markings) return null
  return (
    <div aria-hidden className="absolute inset-0 flex translate-y-[8vh] items-center justify-center" style={{ zIndex: 1 }}>
      <div className="relative aspect-[2/1] w-[min(98vw,150vh,1600px)] min-w-[360px]">
        <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="absolute inset-0 h-full w-full overflow-visible">
          <defs>
            {/* the floor and its joints fade out away from the car instead of ending on a hard edge */}
            <radialGradient id="pit-floor-fade" gradientUnits="userSpaceOnUse" cx="500" cy="280" r="620">
              <stop offset="0.35" stopColor="#fff" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </radialGradient>
            <mask id="pit-floor-mask" maskUnits="userSpaceOnUse" x="-1000" y="-1000" width="3000" height="2500">
              <rect x="-1000" y="-1000" width="3000" height="2500" fill="url(#pit-floor-fade)" />
            </mask>
          </defs>
          <g mask="url(#pit-floor-mask)">
            <path data-lane d={toPath(markings.surface)} fill="var(--color-deep)" fillOpacity={0.16} />
            <path data-lane d={toPath(markings.seams)} fill="var(--color-ink)" fillOpacity={0.1} />
            <path data-lane d={toPath(markings.edges)} fill="var(--color-ink)" fillOpacity={0.6} />
            <path data-lane d={toPath(markings.divider)} fill="var(--color-ink)" fillOpacity={0.5} />
          </g>
          {/* one path (same winding for every stripe), so overlapping joints never show a darker seam */}
          <path data-lane d={toPath(markings.box)} fill="var(--color-accent)" fillOpacity={0.9} />
        </svg>
      </div>
    </div>
  )
}
