import { useEffect, useId, useRef } from 'react'
import gsap from 'gsap'

/**
 * Menu glyph: a mini Red Bull RB19 in side elevation (nose left, tail right)
 * inside a 28x20 drafting frame with corner ticks. Strokes use currentColor, so
 * the trigger's text colour drives it. On hover/keyboard focus of `host` the
 * car drives out of the frame to the right and back in from the left with its
 * wheels spinning, and a `</>` tick appears. Only transforms and opacity
 * animate. Reduced motion leaves it static.
 */
const FRAME_CORNERS = [
  'M-2 .5H.5V-2', // top-left
  'M26 -1.5V.5H28.5', // top-right
  'M-2 19.5H.5V22', // bottom-left
  'M26 22V19.5H28.5', // bottom-right
]

const FRONT_WHEEL = { cx: 7.5, cy: 12.4, r: 2.1 }
const REAR_WHEEL = { cx: 21, cy: 12.4, r: 2.4 }

const EXIT_SECONDS = 0.32
const ENTER_SECONDS = 0.42
// Frame width in viewBox units: the car leaves by one full frame and re-enters from the other side.
const TRAVEL = 28

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** `host` is the element whose hover and focus drive the animation (the menu button). */
export function MenuBlueprintIcon({ host }: { host: React.RefObject<HTMLElement | null> }) {
  const svgRef = useRef<SVGSVGElement>(null)
  const clipId = `menu-icon-clip-${useId().replace(/:/g, '')}`

  useEffect(() => {
    const el = host.current
    const svg = svgRef.current
    if (!el || !svg) return

    const car = svg.querySelector('[data-car]')
    const spinners = svg.querySelectorAll('[data-spin]')
    const tag = svg.querySelector('[data-tag]')
    let tl: gsap.core.Timeline | null = null

    const play = () => {
      if (prefersReducedMotion() || tl?.isActive()) return
      tl?.kill()
      tl = gsap
        .timeline()
        .to(car, { x: TRAVEL, duration: EXIT_SECONDS, ease: 'power2.in' })
        .set(car, { x: -TRAVEL })
        .to(car, { x: 0, duration: ENTER_SECONDS, ease: 'power3.out' })
        .fromTo(
          spinners,
          { rotation: 0, transformOrigin: '50% 50%' },
          { rotation: 1080, duration: EXIT_SECONDS + ENTER_SECONDS, ease: 'power1.out' },
          0,
        )
        .to(tag, { opacity: 1, duration: 0.25, ease: 'power1.out' }, 0.15)
    }

    const rest = () => {
      gsap.to(tag, { opacity: 0, duration: 0.2 })
    }

    el.addEventListener('pointerenter', play)
    el.addEventListener('pointerleave', rest)
    // Mouse clicks also focus the button; only keyboard focus should animate.
    const onFocus = () => el.matches(':focus-visible') && play()
    el.addEventListener('focus', onFocus)
    el.addEventListener('blur', rest)
    return () => {
      el.removeEventListener('pointerenter', play)
      el.removeEventListener('pointerleave', rest)
      el.removeEventListener('focus', onFocus)
      el.removeEventListener('blur', rest)
      tl?.kill()
      gsap.killTweensOf(tag)
    }
  }, [host])

  const wheel = (w: typeof FRONT_WHEEL) => (
    <g data-spin>
      <circle cx={w.cx} cy={w.cy} r={w.r} />
      {/* one spoke so the spin is visible */}
      <path d={`M${w.cx - w.r} ${w.cy}H${w.cx + w.r}`} />
    </g>
  )

  return (
    <svg
      ref={svgRef}
      aria-hidden
      viewBox="0 0 28 20"
      className="h-5 w-7 shrink-0 overflow-visible"
      fill="none"
      stroke="currentColor"
      strokeWidth={1}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="1" y="1" width="26" height="18" />
        </clipPath>
      </defs>

      {/* drafting frame + corner ticks (static) */}
      <g>
        <rect x=".5" y=".5" width="27" height="19" strokeWidth=".8" />
        {FRAME_CORNERS.map((d) => (
          <path key={d} d={d} strokeWidth=".8" />
        ))}
      </g>

      {/* RB19 side elevation, nose to tail; clipped to the frame so it can drive out and back in */}
      <g clipPath={`url(#${clipId})`}>
      <g data-car strokeWidth=".9">
        {/* tub, cockpit, airbox, engine cover, tail */}
        <path
          d="M3.5 13.2L9.5 11.2L13 9.8L14.2 7.8H15.8L17 9.8L22 10.4L23.6 12.8"
        />
        {/* floor and front-wing plane */}
        <path d="M2.8 14.8H25" />
        {/* sidepod waterline */}
        <path d="M10.2 12.2H18.4" />
        {/* rear wing: plane and endplate */}
        <path d="M22.4 7.6H25.6M24 7.6V10.6" />
        {wheel(FRONT_WHEEL)}
        {wheel(REAR_WHEEL)}
      </g>
      </g>

      {/* code tick, shown on hover/focus */}
      <text
        data-tag
        x="2.2"
        y="6.2"
        fill="currentColor"
        stroke="none"
        opacity={0}
        style={{ fontFamily: 'var(--font-mono)', fontSize: 3.6 }}
      >
        {'</>'}
      </text>
    </svg>
  )
}
