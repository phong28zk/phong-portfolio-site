import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { useRouter } from '@tanstack/react-router'
import { driver } from '../../content/driver'

/**
 * Pit-stop wipe between routes. On navigation an anthracite curtain sweeps up,
 * then a pit-stop beat plays inside it:
 *   - a `PIT STOP` header + live stopwatch counts up to a 2.0–2.5s stop time,
 *   - the No.28 (Papaya orange) rises from below on a back layer,
 *   - the cut-out McLaren dives into the box (top-right) sitting a touch low so
 *     the 28 reads, holds for the stop, then launches out nose-first to
 *     bottom-left while papaya smoke billows from its rear (upper-right),
 *   - once the car clears, a papaya panel wipes left→right to COVER the screen;
 *     as soon as it covers, the verdict ("PERFECT PITSTOP" / "GOOD PITSTOP",
 *     chosen from the stop time) SLAMS in as a transparent knockout — an SVG
 *     mask cuts the letter shapes out of the papaya solid, so the already-mounted
 *     new page shows THROUGH the letters, Lando-norris.com style,
 *   - the papaya panel then wipes left→right to REVEAL the new page.
 * The car sits on a higher z-layer than the number, overlapping it at centre.
 * Driven by onBeforeNavigate. No-op under reduced motion; never on first load.
 */
export function RouteTransition() {
  const router = useRouter()
  const panelRef = useRef<HTMLDivElement>(null)
  const numberRef = useRef<HTMLSpanElement>(null)
  const carRef = useRef<HTMLDivElement>(null)
  // Papaya brand panel that performs the final Lando-style knockout wipe reveal.
  const wipeRef = useRef<HTMLDivElement>(null)
  // SVG text elements whose content is set from stop time in play() each run.
  const knockLine1Ref = useRef<SVGTextElement>(null)
  const knockLine2Ref = useRef<SVGTextElement>(null)
  // The SVG group that performs the jump-out scale animation.
  const knockGroupRef = useRef<SVGGElement>(null)
  // Holds the in-flight timeline so a rapid re-navigation can kill it before
  // starting a new one — guarantees neither panel gets stranded visible.
  const tlRef = useRef<gsap.core.Timeline | null>(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const panel = panelRef.current
    const number = numberRef.current
    const car = carRef.current
    const wipe = wipeRef.current
    const knockLine1 = knockLine1Ref.current
    const knockLine2 = knockLine2Ref.current
    const knockGroup = knockGroupRef.current
    if (!panel || !number || !car || !wipe || !knockLine1 || !knockLine2 || !knockGroup) return

    const q = gsap.utils.selector(panel)
    const smoke = q('[data-smoke]')
    const smokeExit = q('[data-smoke-exit]')
    const header = q('[data-header]')[0]
    const timer = q('[data-timer]')[0]

    // Clip-path keyframes for the wipe panel: a single continuous left->right
    // sweep. Hidden off the right edge, covers, then exits past the left.
    const WIPE_HIDDEN = 'inset(0 100% 0 0)' // collapsed against the right edge
    const WIPE_COVER = 'inset(0 0% 0 0)'    // full-bleed cover
    const WIPE_GONE = 'inset(0 0 0 100%)'   // collapsed against the left edge

    const play = () => {
      // Kill any in-flight timeline + tweens, then hard-reset BOTH panels to
      // fully hidden BEFORE building the new run. A rapid re-navigation can
      // interrupt mid-sweep, so this is the invariant that prevents either
      // panel from being left stuck over the page.
      tlRef.current?.kill()
      gsap.killTweensOf([panel, number, car, header, wipe, knockGroup, knockLine1, knockLine2, ...smoke, ...smokeExit])
      gsap.set(panel, { autoAlpha: 0, yPercent: 100 })
      gsap.set(wipe, { autoAlpha: 0, clipPath: WIPE_HIDDEN })
      gsap.set(knockGroup, { autoAlpha: 0, scale: 1.6, transformOrigin: '50% 50%' })

      // A believable F1 stop time, fresh each navigation.
      const stop = 2 + Math.random() * 0.5
      // A sub-2.2s stop reads as flawless; anything slower is merely good.
      // The SVG text nodes are updated here — line1 = qualifier word, line2 = PITSTOP.
      knockLine1.textContent = stop < 2.2 ? 'PERFECT' : 'GOOD'
      knockLine2.textContent = 'PITSTOP'

      const counter = { v: 0 }
      const renderTime = () => {
        if (timer) timer.textContent = `${counter.v.toFixed(2)}s`
      }
      renderTime()

      tlRef.current = gsap
        // If interrupted, force BOTH panels hidden so neither can linger.
        .timeline({
          onInterrupt: () => {
            gsap.set(panel, { autoAlpha: 0 })
            gsap.set(wipe, { autoAlpha: 0, clipPath: WIPE_HIDDEN })
          },
        })
        .set(panel, { autoAlpha: 1, yPercent: 100 })
        .set(header, { autoAlpha: 0, y: -16 })
        .set(number, { autoAlpha: 0, yPercent: 90, scale: 0.92 })
        .set(car, { autoAlpha: 0, x: '58vw', y: '-50vh', scale: 1.06, filter: 'blur(14px)' })
        .set([...smoke, ...smokeExit], { autoAlpha: 0, scale: 0.4 })
        .set(wipe, { autoAlpha: 0, clipPath: WIPE_HIDDEN })
        // Knockout group starts invisible + oversized; it bursts in after cover.
        .set(knockGroup, { autoAlpha: 0, scale: 1.6, transformOrigin: '50% 50%' })
        .to(panel, { yPercent: 0, duration: 0.4, ease: 'expo.out' })
        // pit-stop header + stopwatch begins
        .to(header, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power3.out' }, 0.12)
        .to(counter, { v: stop, duration: 1.0, ease: 'none', onUpdate: renderTime }, 0.2)
        // No.28 rises on the back layer
        .to(number, { autoAlpha: 1, yPercent: 0, scale: 1, duration: 0.5, ease: 'power3.out' }, 0.16)
        // car dives into the box (top-right -> centre, pushed a little low)
        .to(car, { autoAlpha: 1, x: '0vw', y: '8vh', scale: 1, filter: 'blur(0px)', duration: 0.46, ease: 'power3.out' }, 0.2)
        // idle exhaust drifts off the rear while parked
        .to(smoke, { autoAlpha: 0.4, scale: 1, duration: 0.5, ease: 'power2.out', stagger: 0.06 }, 0.5)
        // the stop — a small jack settle while the clock runs
        .to(car, { y: '9.4vh', duration: 0.14, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 0.82)
        // launch out — nose-first to bottom-left; smoke burst off the rear
        .to(car, { x: '-58vw', y: '56vh', scale: 0.8, filter: 'blur(16px)', autoAlpha: 0, duration: 0.42, ease: 'power2.in' }, 1.25)
        .to(number, { autoAlpha: 0, yPercent: -30, duration: 0.4, ease: 'power2.in' }, 1.32)
        .to(smoke, { autoAlpha: 0.55, scale: 1.7, duration: 0.5, ease: 'power1.out' }, 1.25)
        .to(smokeExit, { autoAlpha: 0.75, scale: 1.3, duration: 0.5, ease: 'power2.out', stagger: 0.08 }, 1.3)
        .to(header, { autoAlpha: 0, y: -10, duration: 0.22, ease: 'power2.in' }, 1.8)
        .to([...smoke, ...smokeExit], { autoAlpha: 0, scale: 2, duration: 0.5, ease: 'power1.out' }, 1.9)
        // ICON WIPE — papaya panel sweeps left->right to COVER the screen.
        // The knockout SVG (inside the panel) is already mounted but invisible.
        .set(wipe, { autoAlpha: 1, clipPath: WIPE_HIDDEN }, 2.55)
        .to(wipe, { clipPath: WIPE_COVER, duration: 0.5, ease: 'expo.inOut' }, 2.55)
        // Dark pit panel drops out the instant it's fully covered.
        .set(panel, { autoAlpha: 0, yPercent: 100 }, 3.05)
        // KNOCKOUT SLAM — the verdict text group bursts from oversized to 1×
        // with a punchy overshoot. Letters are transparent holes in the papaya,
        // so the already-mounted new page bleeds through the letter shapes.
        .to(knockGroup, { autoAlpha: 1, scale: 1, duration: 0.45, ease: 'back.out(2.2)', transformOrigin: '50% 50%' }, 3.08)
        // Hold the knockout moment so the eye can read the bleed-through.
        // Then wipe left->right to REVEAL the new page.
        .to(wipe, { clipPath: WIPE_GONE, duration: 0.55, ease: 'expo.inOut' }, 3.75)
        // Both panels guaranteed fully hidden + clipped out at the end.
        .set(wipe, { autoAlpha: 0, clipPath: WIPE_HIDDEN })
    }

    return router.subscribe('onBeforeNavigate', play)
  }, [router])

  return (
    <>
    <div
      ref={panelRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden bg-bg"
      style={{ zIndex: 'var(--z-transition)', opacity: 0 }}
    >
      {/* frame decor */}
      <div aria-hidden className="bg-telemetry-grid absolute inset-0 opacity-25" />
      <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-papaya" />
      <span aria-hidden className="absolute left-8 top-8 h-12 w-12 border-l border-t border-papaya/70" />
      <span aria-hidden className="absolute bottom-8 right-8 h-12 w-12 border-b border-r border-papaya/70" />

      {/* PIT STOP header + live stopwatch */}
      <div data-header className="absolute top-[13%] left-1/2 flex -translate-x-1/2 flex-col items-center gap-2" style={{ zIndex: 5 }}>
        <span className="font-mono text-[0.72rem] uppercase tracking-[0.55em] text-papaya">Pit Stop</span>
        <span data-timer className="font-mono text-[clamp(1.6rem,4.6vw,2.8rem)] font-semibold tabular-nums leading-none text-ink">
          0.00s
        </span>
      </div>

      {/* exhaust trail — drifts off the rear (upper-right) while parked */}
      <div aria-hidden className="absolute inset-0">
        {[
          'left-[60%] top-[40%] h-[32vh] w-[32vh]',
          'left-[69%] top-[34%] h-[24vh] w-[24vh]',
        ].map((pos) => (
          <span
            key={pos}
            data-smoke
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full blur-[42px] ${pos}`}
            style={{ background: 'radial-gradient(circle, color-mix(in oklab, var(--color-papaya) 16%, transparent), transparent 70%)' }}
          />
        ))}
      </div>

      {/* papaya smoke burst — billows off the rear as the car launches out */}
      <div aria-hidden className="absolute inset-0">
        {[
          'left-[55%] top-[47%] h-[42vh] w-[42vh]',
          'left-[64%] top-[39%] h-[30vh] w-[30vh]',
        ].map((pos) => (
          <span
            key={pos}
            data-smoke-exit
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full blur-[46px] ${pos}`}
            style={{ background: 'radial-gradient(circle, color-mix(in oklab, var(--color-papaya) 40%, transparent), transparent 72%)' }}
          />
        ))}
      </div>

      {/* No.28 — back layer, rises from below, overlapped by the car */}
      <span
        ref={numberRef}
        className="font-signature text-[clamp(7rem,24vw,16rem)] leading-none tracking-[0.02em] text-papaya drop-shadow-[0_0_44px_rgba(255,128,0,0.45)]"
        style={{ zIndex: 2 }}
      >
        {driver.number}
      </span>

      {/* cut-out McLaren — front layer, small enough that the 28 reads behind it */}
      <div
        ref={carRef}
        className="absolute inset-0 flex items-center justify-center will-change-transform"
        style={{ zIndex: 3 }}
      >
        <img
          src="/media/mclaren-car.webp"
          alt=""
          className="h-auto w-[min(52vw,720px)] select-none drop-shadow-[0_30px_60px_rgba(0,0,0,0.55)]"
          draggable={false}
        />
      </div>

      {/* brand sign-off */}
      <span className="absolute bottom-10 left-1/2 -translate-x-1/2 font-mono text-[0.7rem] uppercase tracking-[0.5em] text-silver" style={{ zIndex: 4 }}>
        {driver.name}
      </span>
    </div>

    {/* Papaya brand panel for the final Lando-style knockout wipe reveal.
        Sits one layer above the dark pit panel so it covers it before the reveal.
        An inline SVG fills the panel; a mask with black text on white cuts the
        letter shapes OUT of the papaya solid, so the mounted new page shows
        THROUGH the letters as transparent holes. CSS mix-blend-mode cannot
        produce a true hole to underlying DOM layers, so SVG mask is the only
        technique that achieves this correctly. The SVG group is
        absolute-centred (via viewBox + text x="50%") and clipped by the panel,
        so the knockout rides the moving wipe edge with no counter-translate. */}
    <div
      ref={wipeRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 overflow-hidden"
      style={{ zIndex: 'calc(var(--z-transition) + 1)', opacity: 0, clipPath: 'inset(0 100% 0 0)' }}
    >
      {/* SVG fills the entire fixed panel. preserveAspectRatio="xMidYMid meet"
          keeps the text centred at any viewport ratio.
          Mask technique: white rect = fully visible papaya; black text = holes.
          The mask is applied to the papaya fill rect, so everywhere the mask is
          black (the letter interiors) the papaya is fully transparent — the
          page behind the fixed panel bleeds through those exact pixel shapes. */}
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 1000 600"
        preserveAspectRatio="xMidYMid meet"
        xmlns="http://www.w3.org/2000/svg"
        style={{ position: 'absolute', inset: 0 }}
      >
        <defs>
          <mask id="verdict-knockout">
            {/* White background = papaya solid everywhere */}
            <rect width="1000" height="600" fill="white" />
            {/* Black text = transparent holes through which the page shows.
                Archivo Variable (the display font) is loaded globally via CSS,
                so it is available inside SVG text nodes too. Two lines allow
                the qualifying word (PERFECT/GOOD) to sit above PITSTOP. */}
            <g ref={knockGroupRef}>
              <text
                ref={knockLine1Ref}
                x="500"
                y="270"
                textAnchor="middle"
                dominantBaseline="auto"
                fontFamily="'Archivo Variable', 'Archivo', Arial Black, sans-serif"
                fontWeight="900"
                fontSize="190"
                letterSpacing="-2"
                fill="black"
              >
                PERFECT
              </text>
              <text
                ref={knockLine2Ref}
                x="500"
                y="460"
                textAnchor="middle"
                dominantBaseline="auto"
                fontFamily="'Archivo Variable', 'Archivo', Arial Black, sans-serif"
                fontWeight="900"
                fontSize="190"
                letterSpacing="-2"
                fill="black"
              >
                PITSTOP
              </text>
            </g>
          </mask>
        </defs>

        {/* Solid papaya fill with the knockout mask applied.
            Outside the letter shapes this is fully opaque #FF8000;
            inside the letter shapes it is fully transparent. */}
        <rect
          width="1000"
          height="600"
          fill="#FF8000"
          mask="url(#verdict-knockout)"
        />
      </svg>
    </div>
    </>
  )
}
