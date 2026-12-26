import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { IntroStartSheetDrawing } from './intro-start-sheet-drawing'
import { peelFrame } from './sheet-fold-geometry'

// drop-shadow (not box-shadow) so the resting shadow follows the clipped shape while the page peels away
const SHEET_SHADOW = 'drop-shadow(0 18px 24px rgba(3,12,32,0.55))'
const FLAP_SHADOW = 'drop-shadow(0 18px 24px rgba(3,12,32,0.55))'

/**
 * Start screen shown while browser sound is locked: a tilted drafting sheet of the tech stack, drawn as a system
 * diagram, with a play button on top. The press that starts it is the visitor's gesture, so `onStart` runs
 * synchronously inside the handler (it must, to unlock audio); the sheet then peels off from its bottom-right
 * corner like a page lifted from the board, showing the start lights underneath, and `onDone` follows once it has gone.
 */
export function IntroStartSheet({ onStart, onDone }: { onStart: () => void; onDone: () => void }) {
  const sheetRef = useRef<HTMLDivElement>(null)
  const frontRef = useRef<HTMLDivElement>(null)
  const foldShadeRef = useRef<HTMLDivElement>(null)
  const flapWrapRef = useRef<HTMLDivElement>(null)
  const flapRef = useRef<HTMLDivElement>(null)
  const flapShineRef = useRef<HTMLDivElement>(null)
  const plateRef = useRef<HTMLDivElement>(null)
  const pressRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<SVGSVGElement>(null)
  const rippleRefs = useRef<(HTMLSpanElement | null)[]>([])
  const burstRef = useRef<HTMLSpanElement>(null)
  const firedRef = useRef(false)
  const flipRef = useRef<gsap.core.Timeline | null>(null)
  // The latest callbacks, so the mount-only key listener never calls stale ones.
  const callbacksRef = useRef({ onStart, onDone })
  callbacksRef.current = { onStart, onDone }

  const trigger = () => {
    if (firedRef.current) return
    firedRef.current = true
    window.removeEventListener('keydown', trigger)
    // Synchronous on purpose: audio only unlocks inside the user gesture.
    callbacksRef.current.onStart()

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const finish = () => callbacksRef.current.onDone()
    if (reduced) {
      flipRef.current = gsap.timeline({ onComplete: finish }).to(sheetRef.current, { autoAlpha: 0, duration: 0.2 })
      return
    }
    // Measure in layout px (unaffected by the sheet's tilt); the peel geometry lives in this local space.
    const front = frontRef.current
    const flapWrap = flapWrapRef.current
    const flap = flapRef.current
    const shine = flapShineRef.current
    const shade = foldShadeRef.current
    if (!front || !flapWrap || !flap || !shine || !shade) {
      finish()
      return
    }
    const W = front.offsetWidth
    const H = front.offsetHeight
    flapWrap.style.width = `${W}px`
    flapWrap.style.height = `${H}px`
    const proxy = { p: 0 }
    const applyPeel = () => {
      const f = peelFrame(W, H, proxy.p)
      const { angleDeg: a, foldS: s, L } = f
      front.style.clipPath = f.frontClip
      // shadow cast onto the page by the lifted flap, just before the fold
      shade.style.background = `linear-gradient(${a}deg, transparent ${s - 70}px, rgba(3,12,32,0.35) ${s}px, transparent ${s}px)`
      flap.style.clipPath = f.flapClip
      flap.style.transform = f.flapTransform
      // curl highlight hugging the fold, darkening toward the flap's free edge
      shine.style.background = `linear-gradient(${a}deg, transparent 0px, transparent ${s}px, rgba(255,255,255,0.28) ${s}px, rgba(255,255,255,0.08) ${s + 40}px, rgba(3,12,32,0.18) ${s + 160}px, rgba(3,12,32,0.18) ${L}px)`
      flapWrap.style.opacity = String(f.flapOpacity)
    }
    flipRef.current = gsap
      .timeline({ onComplete: finish })
      .to(pressRef.current, { scale: 0.88, duration: 0.12, ease: 'power2.out' }, 0)
      .fromTo(burstRef.current, { scale: 1, autoAlpha: 0.7 }, { scale: 2.6, autoAlpha: 0, duration: 0.45, ease: 'power2.out' }, 0.05)
      .to(plateRef.current, { autoAlpha: 0, duration: 0.25, ease: 'power1.out' }, 0)
      // slow lift at the corner, a glide across the sheet, then a settle as the last of it leaves
      .to(
        proxy,
        {
          p: 1,
          duration: 1.6,
          ease: 'power2.inOut',
          onStart: () => {
            flapWrap.style.visibility = 'visible'
            applyPeel()
          },
          onUpdate: applyPeel,
        },
        0.2,
      )
  }

  useEffect(() => {
    window.addEventListener('keydown', trigger)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const ctx = gsap.context(() => {
      if (reduced) return
      gsap.to(ringRef.current, {
        rotation: 360,
        duration: 26,
        ease: 'none',
        repeat: -1,
        transformOrigin: '50% 50%',
      })
      rippleRefs.current.forEach((el, i) => {
        gsap.fromTo(
          el,
          { scale: 1, autoAlpha: 0.55 },
          {
            scale: 1.9,
            autoAlpha: 0,
            duration: 2.4,
            ease: 'power1.out',
            repeat: -1,
            delay: i * 1.2,
          },
        )
      })
    })
    return () => {
      window.removeEventListener('keydown', trigger)
      ctx.revert()
      flipRef.current?.kill()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- trigger only reads refs, so the mount-time one is always current
  }, [])

  return (
    <div
      className="absolute inset-0 z-[5] grid cursor-pointer place-items-center"
      onClick={(e) => {
        // The intro root skips the whole intro on click; this click only starts it.
        e.stopPropagation()
        trigger()
      }}
    >
      <div
        ref={sheetRef}
        // phone portrait: a taller page tilted less; short landscape: a wide page bounded by the height
        className="relative w-[min(1240px,90vw,128vh)] [transform:rotate(-3.5deg)] max-sm:w-[88vw] max-sm:[transform:rotate(-2.5deg)] [@media(max-height:500px)]:w-[min(1240px,90vw,160vh)]"
        style={{ filter: SHEET_SHADOW }}
      >
        {/* the page still lying flat; clipped to the not-yet-peeled part once the peel starts */}
        <div ref={frontRef} className="bg-blueprint-paper relative aspect-[3/4] border border-line-strong sm:aspect-[3/2] [@media(max-height:500px)]:aspect-[2/1]">
          <div ref={foldShadeRef} aria-hidden className="pointer-events-none absolute inset-0 z-10" />
          <IntroStartSheetDrawing />

          {/* play button over a backing plate so the dimmed modules never fight it */}
          <div
            ref={plateRef}
            className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-3 border border-line-strong bg-deep/85 px-7 py-5 backdrop-blur-[3px] sm:px-9 lg:gap-4 lg:px-12 lg:py-7 max-sm:gap-1.5 [@media(max-height:500px)]:gap-1.5 max-sm:px-4 [@media(max-height:500px)]:px-4 max-sm:py-3 [@media(max-height:500px)]:py-3"
          >
            <div ref={pressRef} className="relative grid h-[8.25rem] w-[8.25rem] place-items-center lg:h-[10.5rem] lg:w-[10.5rem] max-sm:h-[5.25rem] [@media(max-height:500px)]:h-[5.25rem] max-sm:w-[5.25rem] [@media(max-height:500px)]:w-[5.25rem]">
              <svg ref={ringRef} aria-hidden viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full">
                <circle cx="50" cy="50" r="48" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="0.8" strokeDasharray="3 3" />
              </svg>
              {[0, 1].map((i) => (
                <span
                  key={i}
                  ref={(el) => {
                    rippleRefs.current[i] = el
                  }}
                  aria-hidden
                  className="pointer-events-none absolute h-[5.5rem] w-[5.5rem] rounded-full border-2 border-accent opacity-0 lg:h-28 lg:w-28 max-sm:h-14 [@media(max-height:500px)]:h-14 max-sm:w-14 [@media(max-height:500px)]:w-14"
                />
              ))}
              <span
                ref={burstRef}
                aria-hidden
                className="pointer-events-none absolute h-[5.5rem] w-[5.5rem] rounded-full border-2 border-accent opacity-0 lg:h-28 lg:w-28 max-sm:h-14 [@media(max-height:500px)]:h-14 max-sm:w-14 [@media(max-height:500px)]:w-14"
              />
              <button
                type="button"
                aria-label="Start the intro with sound"
                className="relative grid h-[5.5rem] w-[5.5rem] cursor-pointer place-items-center rounded-full bg-accent transition-[transform,box-shadow] duration-200 hover:scale-[1.06] hover:shadow-[0_0_34px_8px_rgba(255,201,6,0.5)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/80 sm:h-24 sm:w-24 lg:h-28 lg:w-28 max-sm:h-14 [@media(max-height:500px)]:h-14 max-sm:w-14 [@media(max-height:500px)]:w-14"
              >
                <svg aria-hidden viewBox="0 0 24 24" className="h-9 w-9 translate-x-[7%] sm:h-10 sm:w-10 lg:h-12 lg:w-12 max-sm:h-6 [@media(max-height:500px)]:h-6 max-sm:w-6 [@media(max-height:500px)]:w-6">
                  <path
                    d="M8.5 5.6v12.8c0 .8.9 1.3 1.6.8l9.4-6.4c.6-.4.6-1.2 0-1.6L10.1 4.8c-.7-.5-1.6 0-1.6.8z"
                    fill="#fff"
                    stroke="#fff"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
            <span className="font-signature text-2xl uppercase leading-none lg:text-4xl tracking-[0.06em] text-ink max-sm:text-[1.25rem] [@media(max-height:500px)]:text-[1.25rem]">Press start</span>
            <span className="font-mono text-[0.55rem] uppercase tracking-[0.22em] text-muted lg:text-[0.65rem] max-sm:whitespace-nowrap [@media(max-height:500px)]:whitespace-nowrap max-sm:text-[0.45rem] [@media(max-height:500px)]:text-[0.45rem]">
              sound on &middot; <span className="max-sm:hidden [@media(max-height:500px)]:hidden">click or any key</span>
              <span className="hidden max-sm:inline [@media(max-height:500px)]:inline">tap</span>
            </span>
          </div>
        </div>

        {/* the peeled part: the back of the paper, mirrored across the fold so it lies folded over the page */}
        <div
          ref={flapWrapRef}
          aria-hidden
          className="pointer-events-none absolute left-0 top-0"
          style={{
            visibility: 'hidden',
            transformOrigin: '0 0',
            filter: FLAP_SHADOW,
          }}
        >
          <div
            ref={flapRef}
            className="absolute inset-0 border border-line-strong"
            style={{
              transformOrigin: '0 0',
              backgroundColor: 'var(--color-bg-2)',
              clipPath: 'polygon(0 0,0 0,0 0)',
            }}
          >
            <div
              className="absolute inset-0"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)',
                backgroundSize: '32px 32px',
              }}
            />
            <div ref={flapShineRef} className="absolute inset-0" />
          </div>
        </div>
      </div>
    </div>
  )
}
