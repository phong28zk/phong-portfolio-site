import { useEffect, useRef, useState } from 'react'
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
 *   - after it clears, the verdict lands as ONE element: a papaya knockout panel
 *     with the two words — line 1 `PERFECT`/`GOOD` (from the stop time), line 2
 *     `PITSTOP` — punched out as transparent holes (a single SVG mask). It pops
 *     in over the dark pit panel, so the holes read as crisp DARK words on
 *     papaya — the "solid" beat. The words never move/resize after this.
 *   - the reveal is a seamless backdrop swap, no colour flip: the dark pit panel
 *     fades out behind the papaya knockout, so the same holes now show the NEW
 *     PAGE (mounted further behind on a lower z) — the words read as transparent
 *     windows. Then the whole papaya knockout fades out uniformly (with a tiny
 *     scale "jump" for the pop), revealing the page cleanly — no sliding curtain,
 *     no flat-colour flash, because a uniform autoAlpha fade never parks a solid
 *     papaya glyph-gap centre-screen the way a giant scale-up would.
 * The car sits on a higher z-layer than the number, overlapping it at centre.
 * Driven by onBeforeNavigate. No-op under reduced motion; never on first load.
 */
export function RouteTransition() {
  const router = useRouter()
  const panelRef = useRef<HTMLDivElement>(null)
  const numberRef = useRef<HTMLSpanElement>(null)
  const carRef = useRef<HTMLDivElement>(null)
  // The knockout reveal layer (SVG) sits on its own fixed surface just ABOVE
  // the dark panel (same z, later in DOM). The dark panel shows through the
  // holes for the "solid" beat; once it fades, the new page (lower z, mounted
  // behind) shows through instead — a seamless backdrop swap.
  const knockoutRef = useRef<HTMLDivElement>(null)
  // The text group inside the SVG mask — given a small punchy scale "jump" for
  // the reveal pop (NOT scaled to giant size, which would flash flat papaya).
  const koGroupRef = useRef<SVGGElement>(null)
  // The first verdict word in the mask, set per-navigation to PERFECT / GOOD.
  const koVerdictRef = useRef<SVGTextElement>(null)
  // Holds the in-flight timeline so a rapid re-navigation can kill it before
  // starting a new one — guarantees no layer ever gets stranded visible.
  const tlRef = useRef<gsap.core.Timeline | null>(null)

  // Actual viewport pixel dimensions drive the SVG viewBox so 1 user-unit = 1 px.
  // This eliminates `preserveAspectRatio="slice"` distortion on narrow portrait
  // phones where the old 100×100 unit-box scaled glyphs to full-bleed and clipped.
  // Lazy initialiser reads window immediately on the client so the SVG is present
  // in the first render — the GSAP effect (which runs after render) sees attached
  // refs. On SSR `window` is undefined → falls back to 0,0 (nothing visible).
  const [vp, setVp] = useState<{ w: number; h: number }>(() =>
    typeof window !== 'undefined'
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: 0, h: 0 },
  )

  useEffect(() => {
    const update = () => setVp({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const panel = panelRef.current
    const number = numberRef.current
    const car = carRef.current
    const knockout = knockoutRef.current
    const koGroup = koGroupRef.current
    const koVerdict = koVerdictRef.current
    if (!panel || !number || !car || !knockout || !koGroup || !koVerdict) return

    const q = gsap.utils.selector(panel)
    const smoke = q('[data-smoke]')
    const smokeExit = q('[data-smoke-exit]')
    const header = q('[data-header]')[0]
    const timer = q('[data-timer]')[0]

    const play = () => {
      // Kill any in-flight timeline + tweens, then hard-reset BOTH the panel
      // and the knockout layer to fully hidden BEFORE building the new run. A
      // rapid re-navigation can interrupt mid-flight, so this is the invariant
      // that prevents either surface from being left stuck over the page.
      tlRef.current?.kill()
      gsap.killTweensOf([panel, number, car, header, knockout, koGroup, ...smoke, ...smokeExit])
      gsap.set(panel, { autoAlpha: 0, yPercent: 100 })
      gsap.set(knockout, { autoAlpha: 0, scale: 1 })
      gsap.set(koGroup, { scale: 1 })
      // A believable F1 stop time, fresh each navigation. Under ~2.2s reads as
      // a flawless stop; otherwise still a solid one.
      const stop = 2 + Math.random() * 0.5
      const word = stop < 2.2 ? 'PERFECT' : 'GOOD'
      koVerdict.textContent = word
      const counter = { v: 0 }
      const renderTime = () => {
        if (timer) timer.textContent = `${counter.v.toFixed(2)}s`
      }
      renderTime()

      tlRef.current = gsap
        // If interrupted, force EVERY full-screen layer hidden so none linger.
        .timeline({ onInterrupt: () => gsap.set([panel, knockout], { autoAlpha: 0 }) })
        .set(panel, { autoAlpha: 1, yPercent: 100 })
        .set(header, { autoAlpha: 0, y: -16 })
        .set(number, { autoAlpha: 0, yPercent: 90, scale: 0.92 })
        .set(car, { autoAlpha: 0, x: '58vw', y: '-50vh', scale: 1.06, filter: 'blur(14px)' })
        .set([...smoke, ...smokeExit], { autoAlpha: 0, scale: 0.4 })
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
        // car has cleared (~1.67). The verdict lands as ONE element — the papaya
        // knockout pops in OVER the still-present dark panel, so its holes read
        // as crisp dark words on papaya (the "solid" beat). A soft scale/alpha
        // pop, no size-jump, no crossfade with a second layer.
        .to(header, { autoAlpha: 0, y: -10, duration: 0.22, ease: 'power2.in' }, 1.7)
        .fromTo(
          knockout,
          { autoAlpha: 0, scale: 0.9 },
          { autoAlpha: 1, scale: 1, duration: 0.46, ease: 'expo.out' },
          1.78,
        )
        .to([...smoke, ...smokeExit], { autoAlpha: 0, scale: 2, duration: 0.5, ease: 'power1.out' }, 1.8)
        // backdrop swap: fade the dark pit panel out behind the papaya knockout.
        // The holes were showing the dark panel; now they show the NEW PAGE
        // (mounted behind on a lower z). Same words, no move/resize — they simply
        // turn from dark words into transparent windows. Seamless.
        .to(panel, { autoAlpha: 0, duration: 0.4, ease: 'power2.inOut' }, 2.4)
        // jump-out + reveal: a punchy but contained scale "jump" on the text
        // group for the pop, while the whole papaya panel fades out uniformly to
        // reveal the page. The uniform fade (not a giant glyph scale-up) means
        // zero flat-colour flash; the gentle panel scale-up adds depth.
        .to(koGroup, { scale: 1.28, duration: 0.5, ease: 'back.out(2.2)' }, 2.78)
        .to(knockout, { scale: 1.06, duration: 0.58, ease: 'expo.inOut' }, 2.78)
        .to(knockout, { autoAlpha: 0, duration: 0.56, ease: 'power2.inOut' }, 2.84)
        // final guaranteed-hidden state for every full-screen layer
        .set([panel, knockout], { autoAlpha: 0 })
        .set([knockout, koGroup], { scale: 1 })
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

    {/* Knockout reveal layer — the ONE verdict element. A papaya panel with the
        two words punched out as transparent holes (a single SVG mask). It pops
        in OVER the dark pit panel (rendered later in DOM, so it stacks on top at
        the same z) — the holes show the dark panel → crisp dark words on papaya.
        Once the dark panel fades, the holes show the new page (lower z, mounted
        behind) → the same words become transparent windows. The whole panel then
        fades out uniformly to reveal the page. Hidden until the timeline pops it
        in; never moves/resizes during the backdrop swap.

        viewBox = actual viewport px so 1 user-unit = 1 px — no slice distortion.
        Font size computed from real px dimensions, capped so text stays within
        ~78% viewport width with margin on every breakpoint (phone → desktop). */}
    <div
      ref={knockoutRef}
      aria-hidden
      className="pointer-events-none fixed inset-0"
      style={{ zIndex: 'var(--z-transition)', opacity: 0, visibility: 'hidden' }}
    >
      {vp.w > 0 && (() => {
        const { w, h } = vp
        // Base font size from viewport fractions: 12% of width, 16% of height.
        // Cap by width: "PITSTOP" (7 glyphs) must fit within 78% of the viewport
        // with padding — empirical glyph-width factor ~4.2 for this display font.
        const fsRaw = Math.min(w * 0.12, h * 0.16)
        const fsCappedByWidth = (w * 0.78) / 4.2
        const fs = Math.min(fsRaw, fsCappedByWidth)
        // Line gap: half a line-height between the two baselines keeps the block
        // visually centred — ~56% of font size feels balanced for all-caps.
        const lineGap = fs * 0.56
        return (
          <svg
            width="100%"
            height="100%"
            viewBox={`0 0 ${w} ${h}`}
            // With an exact-pixel viewBox preserveAspectRatio is a no-op, but
            // "xMidYMid meet" is explicit defensive intent: never crop content.
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              {/* white = papaya panel shows; black = transparent hole (backdrop shows) */}
              <mask id="route-knockout" maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
                <rect x="0" y="0" width={w} height={h} fill="#fff" />
                <g
                  ref={koGroupRef}
                  fill="#000"
                  textAnchor="middle"
                  style={{
                    // var() resolves reliably in the style prop (not as an SVG
                    // presentation attribute), matching the rest of the codebase.
                    fontFamily: 'var(--font-signature)',
                    // Computed in px from real viewport dimensions (see above) so
                    // font size is proportional and contained on every breakpoint.
                    fontSize: `${fs}px`,
                    // The reveal scale "jump" stays centred on the glyph block,
                    // not the SVG's top-left origin — the standard SVG pitfall.
                    transformBox: 'fill-box',
                    transformOrigin: '50% 50%',
                  }}
                >
                  {/* Two lines centred on the viewport mid-point, separated by
                      lineGap above/below so the block reads as a tight pair. */}
                  <text
                    ref={koVerdictRef}
                    x={w / 2}
                    y={h / 2 - lineGap}
                    dominantBaseline="central"
                  >
                    PERFECT
                  </text>
                  <text
                    x={w / 2}
                    y={h / 2 + lineGap}
                    dominantBaseline="central"
                  >
                    PITSTOP
                  </text>
                </g>
              </mask>
            </defs>
            <rect x="0" y="0" width={w} height={h} fill="var(--color-papaya)" mask="url(#route-knockout)" />
          </svg>
        )
      })()}
    </div>
    </>
  )
}
