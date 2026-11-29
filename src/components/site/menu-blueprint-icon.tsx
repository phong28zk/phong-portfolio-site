import { useEffect, useRef } from 'react'
import gsap from 'gsap'

/**
 * Menu glyph: a mini Red Bull RB19 in side elevation (nose left, tail right)
 * inside a 28x20 drafting frame with corner ticks. Strokes use currentColor, so
 * the trigger's text colour drives it. On hover/keyboard focus of `host` the
 * line work redraws left to right, both wheels turn once and a `</>` tick
 * appears. Reduced motion leaves it static.
 */
const FRAME_CORNERS = [
  'M-2 .5H.5V-2', // top-left
  'M26 -1.5V.5H28.5', // top-right
  'M-2 19.5H.5V22', // bottom-left
  'M26 22V19.5H28.5', // bottom-right
]

const FRONT_WHEEL = { cx: 7.5, cy: 12.4, r: 2.1 }
const REAR_WHEEL = { cx: 21, cy: 12.4, r: 2.4 }

const DRAW_SECONDS = 0.6
const SPIN_SECONDS = 0.6

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** `host` is the element whose hover and focus drive the animation (the menu button). */
export function MenuBlueprintIcon({ host }: { host: React.RefObject<HTMLElement | null> }) {
  const svgRef = useRef<SVGSVGElement>(null)

  useEffect(() => {
    const el = host.current
    const svg = svgRef.current
    if (!el || !svg) return

    const strokes = svg.querySelectorAll('[data-draw]')
    const spinners = svg.querySelectorAll('[data-spin]')
    const tag = svg.querySelector('[data-tag]')

    const play = () => {
      if (prefersReducedMotion()) return
      gsap.killTweensOf([strokes, spinners, tag])
      gsap.fromTo(
        strokes,
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, duration: DRAW_SECONDS, ease: 'power2.out' },
      )
      gsap.fromTo(
        spinners,
        { rotation: 0 },
        { rotation: 360, duration: SPIN_SECONDS, ease: 'power2.inOut' },
      )
      gsap.to(tag, { opacity: 1, duration: 0.25, delay: 0.2, ease: 'power1.out' })
    }

    const rest = () => {
      gsap.killTweensOf([strokes, spinners, tag])
      gsap.set(strokes, { strokeDashoffset: 0 })
      gsap.set(spinners, { rotation: 0 })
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
      gsap.killTweensOf([strokes, spinners, tag])
    }
  }, [host])

  const wheel = (w: typeof FRONT_WHEEL) => (
    <g data-spin style={{ transformOrigin: `${w.cx}px ${w.cy}px` }}>
      <circle data-draw pathLength={1} cx={w.cx} cy={w.cy} r={w.r} />
      {/* one spoke so the single turn is visible */}
      <path data-draw pathLength={1} d={`M${w.cx - w.r} ${w.cy}H${w.cx + w.r}`} />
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
      style={{ strokeDasharray: 1 }}
    >
      {/* drafting frame + corner ticks (static, solid) */}
      <g style={{ strokeDasharray: 'none' }}>
        <rect x=".5" y=".5" width="27" height="19" strokeWidth=".8" />
        {FRAME_CORNERS.map((d) => (
          <path key={d} d={d} strokeWidth=".8" />
        ))}
      </g>

      {/* RB19 side elevation, nose to tail */}
      <g strokeWidth=".9">
        {/* tub, cockpit, airbox, engine cover, tail */}
        <path
          data-draw
          pathLength={1}
          d="M3.5 13.2L9.5 11.2L13 9.8L14.2 7.8H15.8L17 9.8L22 10.4L23.6 12.8"
        />
        {/* floor and front-wing plane */}
        <path data-draw pathLength={1} d="M2.8 14.8H25" />
        {/* sidepod waterline */}
        <path data-draw pathLength={1} d="M10.2 12.2H18.4" />
        {/* rear wing: plane and endplate */}
        <path data-draw pathLength={1} d="M22.4 7.6H25.6M24 7.6V10.6" />
        {wheel(FRONT_WHEEL)}
        {wheel(REAR_WHEEL)}
      </g>

      {/* code tick, shown on hover/focus */}
      <text
        data-tag
        x="2.2"
        y="6.2"
        fill="currentColor"
        stroke="none"
        opacity={0}
        style={{ strokeDasharray: 'none', fontFamily: 'var(--font-mono)', fontSize: 3.6 }}
      >
        {'</>'}
      </text>
    </svg>
  )
}
