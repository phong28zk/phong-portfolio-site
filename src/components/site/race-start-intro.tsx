import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'

const COLUMNS = [0, 1, 2, 3, 4]
const ROWS = [0, 1]

/**
 * F1 race-start intro, shown once per session on first load. Five columns of
 * red lights illuminate left-to-right, hold, then all go out together — the
 * "lights out and away we go" moment — and the overlay launches up to reveal
 * the site. Skippable by click. No-op under reduced motion or if already played.
 * Sits above everything (including the route transition). Client-only animation.
 */
export function RaceStartIntro() {
  const rootRef = useRef<HTMLDivElement>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let played = false
    try {
      played = sessionStorage.getItem('rs-played') === '1'
    } catch {
      /* storage blocked — just play it */
    }
    if (reduced || played) {
      setDone(true)
      return
    }
    try {
      sessionStorage.setItem('rs-played', '1')
    } catch {
      /* ignore */
    }
    const root = rootRef.current
    if (!root) return
    const q = gsap.utils.selector(root)
    const lamps = q('[data-on]')
    const go = q('[data-go]')

    const tl = gsap.timeline({ onComplete: () => setDone(true) })
    tl.set(lamps, { autoAlpha: 0 }).set(go, { autoAlpha: 0, scale: 0.9, y: 14 })
    // lights illuminate, column by column
    COLUMNS.forEach((c) => {
      tl.to(q(`[data-col="${c}"]`), { autoAlpha: 1, duration: 0.16, ease: 'power2.out' }, 0.4 + c * 0.32)
    })
    // hold the tension, then LIGHTS OUT (all at once) + the line + launch away
    tl.to(lamps, { autoAlpha: 0, duration: 0.1 }, '+=0.55')
      .to(go, { autoAlpha: 1, scale: 1, y: 0, duration: 0.42, ease: 'back.out(1.8)' }, '<')
      .to(root, { yPercent: -100, duration: 0.74, ease: 'expo.inOut' }, '+=0.5')

    return () => {
      tl.kill()
    }
  }, [])

  if (done) return null

  return (
    <div
      ref={rootRef}
      onClick={() => setDone(true)}
      className="fixed inset-0 flex cursor-pointer flex-col items-center justify-center gap-12 overflow-hidden bg-bg"
      style={{ zIndex: 90 }}
    >
      <div aria-hidden className="bg-telemetry-grid pointer-events-none absolute inset-0 opacity-30 [mask-image:radial-gradient(ellipse_at_center,#000,transparent_75%)]" />
      <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-papaya" />

      {/* start-light gantry: five columns, two red lamps each */}
      <div className="relative z-[2] flex gap-3 sm:gap-6">
        {COLUMNS.map((c) => (
          <div key={c} className="flex flex-col gap-3 rounded-md border border-line/60 bg-black/60 p-2 sm:p-2.5">
            {ROWS.map((r) => (
              <span key={r} className="relative h-9 w-9 rounded-full bg-[#240808] sm:h-12 sm:w-12">
                <span
                  data-on
                  data-col={c}
                  className="absolute inset-0 rounded-full bg-[#e10600] opacity-0"
                  style={{ boxShadow: '0 0 24px 5px rgba(225,6,0,0.72)' }}
                />
              </span>
            ))}
          </div>
        ))}
      </div>

      {/* the line — appears as the lights go out */}
      <div data-go className="relative z-[2] flex flex-col items-center gap-2 text-center opacity-0">
        <span className="font-signature text-[clamp(2.2rem,8.5vw,5.5rem)] uppercase leading-none tracking-[0.02em] text-papaya drop-shadow-[0_0_32px_rgba(255,128,0,0.5)]">
          Lights Out
        </span>
        <span className="font-mono text-[clamp(0.68rem,2vw,1rem)] uppercase tracking-[0.42em] text-silver">
          and away we go
        </span>
      </div>

      <span aria-hidden className="absolute bottom-8 font-mono text-[0.6rem] uppercase tracking-[0.3em] text-muted">
        click to skip
      </span>
    </div>
  )
}
