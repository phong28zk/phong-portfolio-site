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
 *   - after it clears, the verdict lands as two solid papaya words — line 1
 *     `PERFECT`/`GOOD` (from the stop time), line 2 `PITSTOP` — that pop in and
 *     hold,
 *   - then those same words turn TRANSPARENT and jump out to reveal the page:
 *     a knockout layer (the dark panel colour with the two words punched out as
 *     holes) crossfades in over the solid words, then its text scales up so the
 *     holes grow until the new page — mounted behind on a lower z — is fully
 *     revealed. The scale-up IS the reveal; no sliding curtain.
 * The car sits on a higher z-layer than the number, overlapping it at centre.
 * Driven by onBeforeNavigate. No-op under reduced motion; never on first load.
 */
export function RouteTransition() {
  const router = useRouter()
  const panelRef = useRef<HTMLDivElement>(null)
  const numberRef = useRef<HTMLSpanElement>(null)
  const carRef = useRef<HTMLDivElement>(null)
  // The knockout reveal layer (SVG) sits on its own fixed surface at the same
  // z as the panel; the new page renders behind it, showing through the holes.
  const knockoutRef = useRef<HTMLDivElement>(null)
  // The scaled text group inside the SVG mask — growing it grows the holes.
  const koGroupRef = useRef<SVGGElement>(null)
  // The first verdict word in the mask, set per-navigation to PERFECT / GOOD.
  const koVerdictRef = useRef<SVGTextElement>(null)
  // Holds the in-flight timeline so a rapid re-navigation can kill it before
  // starting a new one — guarantees no layer ever gets stranded visible.
  const tlRef = useRef<gsap.core.Timeline | null>(null)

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
    // The two solid papaya verdict words rendered on the panel itself.
    const verdict = q('[data-verdict]')
    const verdictWord = q('[data-verdict-word]')[0]

    const play = () => {
      // Kill any in-flight timeline + tweens, then hard-reset BOTH the panel
      // and the knockout layer to fully hidden BEFORE building the new run. A
      // rapid re-navigation can interrupt mid-flight, so this is the invariant
      // that prevents either surface from being left stuck over the page.
      tlRef.current?.kill()
      gsap.killTweensOf([panel, number, car, header, knockout, koGroup, ...verdict, ...smoke, ...smokeExit])
      gsap.set(panel, { autoAlpha: 0, yPercent: 100 })
      gsap.set(knockout, { autoAlpha: 0 })
      gsap.set(koGroup, { scale: 1 })
      // A believable F1 stop time, fresh each navigation. Under ~2.2s reads as
      // a flawless stop; otherwise still a solid one.
      const stop = 2 + Math.random() * 0.5
      const word = stop < 2.2 ? 'PERFECT' : 'GOOD'
      if (verdictWord) verdictWord.textContent = word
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
        .set(verdict, { autoAlpha: 0, scale: 0.86, y: 12 })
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
        // car has cleared (~1.67); the verdict lands as two solid papaya words
        .to(header, { autoAlpha: 0, y: -10, duration: 0.22, ease: 'power2.in' }, 1.7)
        .to(verdict, { autoAlpha: 1, scale: 1, y: 0, duration: 0.42, ease: 'back.out(1.7)', stagger: 0.08 }, 1.78)
        .to([...smoke, ...smokeExit], { autoAlpha: 0, scale: 2, duration: 0.5, ease: 'power1.out' }, 1.8)
        // hold the verdict ~0.5s, then crossfade the same words to a knockout: a
        // bright papaya panel floods in with the words punched out as holes while
        // the solid words + dark pit panel fade out — reads as them turning clear.
        .to(knockout, { autoAlpha: 1, duration: 0.34, ease: 'power2.out' }, 2.4)
        .to([...verdict, panel], { autoAlpha: 0, duration: 0.34, ease: 'power2.out' }, 2.4)
        // jump out — scale the holes up until the page behind is fully revealed
        .to(koGroup, { scale: 26, duration: 0.72, ease: 'power4.out' }, 2.7)
        // page is revealed; clear the now hole-only layer
        .to(knockout, { autoAlpha: 0, duration: 0.2, ease: 'power1.in' }, 3.3)
        // final guaranteed-hidden state for every full-screen layer
        .set([panel, knockout], { autoAlpha: 0 })
        .set(koGroup, { scale: 1 })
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

      {/* Verdict — two solid papaya words, centred, that pop in after the car
          clears and then crossfade into the knockout holes below. */}
      <div
        className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center"
        style={{ zIndex: 5 }}
      >
        <span
          data-verdict
          data-verdict-word
          className="font-signature text-[clamp(2.5rem,9vw,5rem)] uppercase leading-[0.9] tracking-[0.02em] text-papaya drop-shadow-[0_0_34px_rgba(255,128,0,0.5)]"
        >
          PERFECT
        </span>
        <span
          data-verdict
          className="font-signature text-[clamp(2.5rem,9vw,5rem)] uppercase leading-[0.9] tracking-[0.02em] text-papaya drop-shadow-[0_0_34px_rgba(255,128,0,0.5)]"
        >
          PITSTOP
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

    {/* Knockout reveal layer — a bright papaya panel with the two verdict words
        punched out as holes (high contrast, lando-style). Sits at the panel's z;
        the new page renders behind it and shows THROUGH the letters. Scaling the text group
        grows the holes until the page is fully revealed (the reveal mechanism
        — no sliding curtain). Hidden until the timeline crossfades it in. */}
    <div
      ref={knockoutRef}
      aria-hidden
      className="pointer-events-none fixed inset-0"
      style={{ zIndex: 'var(--z-transition)', opacity: 0, visibility: 'hidden' }}
    >
      <svg className="h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
        <defs>
          {/* white = papaya panel shows; black = transparent hole (page shows) */}
          <mask id="route-knockout" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
            <rect x="0" y="0" width="100" height="100" fill="#fff" />
            <g
              ref={koGroupRef}
              fill="#000"
              textAnchor="middle"
              style={{
                // var() resolves reliably in the style prop (not as an SVG
                // presentation attribute), matching the rest of the codebase.
                fontFamily: 'var(--font-signature)',
                fontSize: '13px',
                // Keep the scale-up centred on the glyphs, not the SVG's
                // top-left origin — the standard SVG transform pitfall.
                transformBox: 'fill-box',
                transformOrigin: '50% 50%',
              }}
            >
              <text ref={koVerdictRef} x="50" y="44" dominantBaseline="central">
                PERFECT
              </text>
              <text x="50" y="60" dominantBaseline="central">
                PITSTOP
              </text>
            </g>
          </mask>
        </defs>
        <rect x="0" y="0" width="100" height="100" fill="var(--color-papaya)" mask="url(#route-knockout)" />
      </svg>
    </div>
    </>
  )
}
