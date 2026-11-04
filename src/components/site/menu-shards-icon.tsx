import { useEffect, useId, useRef } from 'react'
import gsap from 'gsap'

/**
 * Menu glyph: the sun disc of the Red Bull mark cut into three gold shards.
 *
 * The disc is a clip; five parallel bands sit behind it in a frame rotated by
 * SLANT degrees. Sliding the band group by exactly one PERIOD lands on an
 * identical picture, so the hover loop has no seam. Everything that defines the
 * silhouette is in the constants below.
 */
const VIEW = 24
const DISC_RADIUS = 11.2
const SLANT = 28
const BAND_WIDTH = 6.5
const GAP = 1.4
const PERIOD = BAND_WIDTH + GAP
// Left edge of the first band: three bands plus two gaps span the disc centred.
const FIRST_BAND_X = VIEW / 2 - (3 * BAND_WIDTH + 2 * GAP) / 2
const BAND_X = [-2, -1, 0, 1, 2].map((i) => FIRST_BAND_X + i * PERIOD)

const LOOP_SECONDS = 3.2
const SETTLE_SECONDS = 0.6

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * `host` is the element whose hover and focus drive the loop (the menu button),
 * so the whole trigger reacts, not only the 28px glyph.
 */
export function MenuShardsIcon({ host }: { host: React.RefObject<HTMLElement | null> }) {
  const bandsRef = useRef<SVGGElement>(null)
  const clipId = useId()

  useEffect(() => {
    const el = host.current
    const bands = bandsRef.current
    if (!el || !bands) return

    let loop: gsap.core.Tween | null = null

    const start = () => {
      if (prefersReducedMotion() || loop) return
      gsap.killTweensOf(bands)
      const x0 = gsap.getProperty(bands, 'x') as number
      // One period per repeat: the picture at x0 + PERIOD equals the one at x0,
      // so each repeat restarts without a visible jump.
      loop = gsap.fromTo(
        bands,
        { x: x0 },
        { x: x0 + PERIOD, duration: LOOP_SECONDS, ease: 'none', repeat: -1 },
      )
    }

    const settle = () => {
      if (!loop) return
      loop.kill()
      loop = null
      const x = gsap.getProperty(bands, 'x') as number
      const target = Math.round(x / PERIOD) * PERIOD
      gsap.to(bands, {
        x: target,
        duration: SETTLE_SECONDS,
        ease: 'power3.out',
        // A whole number of periods is the resting picture; reset to 0 so the
        // offset never grows.
        onComplete: () => void gsap.set(bands, { x: 0 }),
      })
    }

    el.addEventListener('pointerenter', start)
    el.addEventListener('pointerleave', settle)
    // Mouse clicks also focus the button; only keyboard focus should loop.
    const onFocus = () => el.matches(':focus-visible') && start()
    el.addEventListener('focus', onFocus)
    el.addEventListener('blur', settle)
    return () => {
      el.removeEventListener('pointerenter', start)
      el.removeEventListener('pointerleave', settle)
      el.removeEventListener('focus', onFocus)
      el.removeEventListener('blur', settle)
      loop?.kill()
      gsap.killTweensOf(bands)
    }
  }, [host])

  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${VIEW} ${VIEW}`}
      className="h-7 w-7 shrink-0 overflow-visible fill-accent transition-colors duration-300 group-hover:fill-accent-hi group-focus-visible:fill-accent-hi"
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx={VIEW / 2} cy={VIEW / 2} r={DISC_RADIUS} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <g transform={`rotate(${SLANT} ${VIEW / 2} ${VIEW / 2})`}>
          <g ref={bandsRef}>
            {BAND_X.map((x) => (
              <rect key={x} x={x} y={-VIEW / 4} width={BAND_WIDTH} height={VIEW * 1.5} />
            ))}
          </g>
        </g>
      </g>
    </svg>
  )
}
