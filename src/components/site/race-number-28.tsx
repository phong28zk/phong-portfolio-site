import { RACE_NUMBER_28_PATH, RACE_NUMBER_28_WIDTH, RACE_NUMBER_28_HEIGHT } from './race-number-28-paths'

const RED = '#DB0A40'
const SHEAR = Math.tan(Math.PI / 6)
// Breathing room around the digits for the sticker border / plate, in glyph cells.
const PAD = 10

type RaceNumber28Variant = 'sticker' | 'plate' | 'outline'

/**
 * The No.28 race number in the image-3 digit design (see race-number-28-paths.ts).
 *   - sticker: red digits with a white outline (paint-order stroke), for the cursor and the pit-stop transition.
 *   - plate: red digits on a white parallelogram plate, for the gantry and the logo.
 *   - outline: white hairline only, for blueprint callouts.
 * Sized by its container: give the wrapper a height (or width); the SVG scales to it.
 */
export function RaceNumber28({ variant = 'sticker', className }: { variant?: RaceNumber28Variant; className?: string }) {
  const w = RACE_NUMBER_28_WIDTH
  const h = RACE_NUMBER_28_HEIGHT
  const padX = PAD * (1 + SHEAR)
  const viewBox = `${-padX} ${-PAD} ${w + padX * 2} ${h + PAD * 2}`
  // The plate edges lean at the same 30 degrees as the digits.
  const right = w - h * SHEAR // unsheared right edge of the digits
  const plate = [
    [-PAD + (h + PAD) * SHEAR, -PAD],
    [right + PAD + (h + PAD) * SHEAR, -PAD],
    [right + PAD - PAD * SHEAR, h + PAD],
    [-PAD - PAD * SHEAR, h + PAD],
  ]
    .map(([x, y]) => `${x.toFixed(2)},${y}`)
    .join(' ')

  return (
    <svg aria-hidden viewBox={viewBox} className={className} style={{ display: 'block', overflow: 'visible' }}>
      {variant === 'plate' && <polygon points={plate} fill="#fff" />}
      {variant === 'outline' ? (
        <path d={RACE_NUMBER_28_PATH} fill="none" stroke="#fff" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
      ) : (
        <path
          d={RACE_NUMBER_28_PATH}
          fill={RED}
          fillRule="evenodd"
          {...(variant === 'sticker' ? { stroke: '#fff', strokeWidth: 9, strokeLinejoin: 'miter' as const, paintOrder: 'stroke' } : {})}
        />
      )}
    </svg>
  )
}
