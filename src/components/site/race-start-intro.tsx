import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { CAR_WAIT_MS, createIntroCarPass, IntroCarLayer } from './intro-car-pass'
import type { IntroCarPass } from './intro-car-pass'

const COLUMNS = [0, 1, 2, 3, 4]
/** Seconds between one column of start lights coming on and the next. */
const LIGHT_STEP = 0.75
const ROWS = [0, 1]

// LED-mesh dot texture for the lamp faces (the F1 light-panel look).
const MESH_OFF =
  'radial-gradient(circle, rgba(0,0,0,0.62) 1.1px, transparent 1.5px)'
const MESH_ON =
  'radial-gradient(circle, rgba(120,0,0,0.65) 1.1px, transparent 1.5px)'

/** sessionStorage flag set once the intro has run; clearing it and reloading plays the intro again (see `/pit-lab`). */
export const INTRO_PLAYED_KEY = 'rs-played'
/** Fired on window when the intro ends or is skipped; other heavy loaders wait for it (see route-transition.tsx). */
export const INTRO_END_EVENT = 'rs-intro-end'
let introPlayedInRuntime = false

function hasPlayedIntro() {
  if (introPlayedInRuntime) return true
  try {
    return sessionStorage.getItem(INTRO_PLAYED_KEY) === '1'
  } catch {
    return false
  }
}

function markIntroPlayed() {
  introPlayedInRuntime = true
  try {
    sessionStorage.setItem(INTRO_PLAYED_KEY, '1')
  } catch {
    /* storage blocked — runtime guard still prevents SPA remount replays */
  }
}

/**
 * Cinematic F1 race-start intro, shown once per session on first load. Five
 * black light pods (two LED lamps each) illuminate red one column at a time at
 * a deliberate 0.75s cadence, hold, then all go out together — the
 * "it's lights out and away we go" moment. The screen drops dark, the live RB22
 * (with its engine sound) crosses it at speed without stopping, and the
 * curtain then lifts to reveal the site. The 3D car loads while the lights run.
 * Skippable by click. No-op under reduced motion / replay.
 */
export function RaceStartIntro() {
  const rootRef = useRef<HTMLDivElement>(null)
  const carPassRef = useRef<IntroCarPass | null>(null)
  const [done, setDone] = useState(false)

  // The intro owns a 3D scene and an audio context while it runs; this frees them wherever it ends.
  const endIntro = () => {
    carPassRef.current?.dispose()
    carPassRef.current = null
    delete document.documentElement.dataset.intro
    window.dispatchEvent(new Event(INTRO_END_EVENT))
  }

  const skipIntro = () => {
    markIntroPlayed()
    endIntro()
    setDone(true)
  }

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced || hasPlayedIntro()) {
      setDone(true)
      return
    }

    const root = rootRef.current
    if (!root) {
      setDone(true)
      return
    }

    const q = gsap.utils.selector(root)
    const lamps = q('[data-on]')
    const go = q('[data-go]')
    const gantry = q('[data-gantry]')
    const dark = q('[data-dark]')
    const skipHint = q('[data-skip-hint]')

    gsap.set(root, { autoAlpha: 1, yPercent: 0 })
    gsap.set(lamps, { autoAlpha: 0 })
    gsap.set(go, { autoAlpha: 0, scale: 0.98, y: 16 })
    gsap.set(gantry, { autoAlpha: 0, scale: 1, y: -24 })
    gsap.set(dark, { autoAlpha: 0 })

    // Start loading the car now: the light sequence is the time it has to arrive.
    document.documentElement.dataset.intro = 'running'
    const carPass = createIntroCarPass(root)
    carPassRef.current = carPass
    let killed = false

    let frameId = 0
    const tl = gsap.timeline({
      paused: true,
      onComplete: () => {
        endIntro()
        setDone(true)
      },
    })
    tl.to(gantry, { autoAlpha: 1, y: 0, duration: 0.55, ease: 'power2.out' }, 0)
    // lights come on, one column every 0.75s — slow and deliberate — each with its beep
    COLUMNS.forEach((c) => {
      tl.to(q(`[data-col="${c}"]`), { autoAlpha: 1, duration: 0.2, ease: 'power2.out' }, 0.7 + c * LIGHT_STEP)
        .add(() => carPass.sound.light(), 0.7 + c * LIGHT_STEP)
    })
    // hold the tension, then LIGHTS OUT — all out, the line appears, launch away
    tl.addLabel('out', '+=0.95')
      .to(lamps, { autoAlpha: 0, duration: 0.12, ease: 'power2.out' }, 'out')
      .to(go, { autoAlpha: 1, scale: 1, y: 0, duration: 0.46, ease: 'back.out(1.7)' }, 'out+=0.04')
      // a beat on the line, then the whole screen drops dark
      .to([gantry, go, skipHint], { scale: 1.08, autoAlpha: 0, duration: 0.35, ease: 'power2.in' }, 'out+=0.55')
      .to(dark, { autoAlpha: 1, duration: 0.35, ease: 'power2.in' }, 'out+=0.55')
      // hold in the dark only if the shot is not ready yet (capped; the poster crosses instead if it never comes). Then the
      // pass is added to the timeline from here, as its length depends on which of the two is shown.
      .add(() => {
        tl.pause()
        void Promise.race([carPass.ready, new Promise((resolve) => globalThis.setTimeout(resolve, CAR_WAIT_MS))]).then(() => {
          if (killed) return
          const at = tl.time() + 0.05
          const seconds = carPass.addTo(tl, at)
          // the cars are leaving the frame: lift the curtain as they clear
          tl.to(root, { yPercent: -100, duration: 0.7, ease: 'expo.inOut' }, at + seconds - 0.1)
          tl.resume()
        })
      }, 'out+=0.9')
      // keeps the timeline open past the pause above, so it cannot complete before the pass has been added
      .to({}, { duration: 0.1 }, 'out+=0.95')

    frameId = window.requestAnimationFrame(() => {
      markIntroPlayed()
      tl.play(0)
    })

    return () => {
      killed = true
      window.cancelAnimationFrame(frameId)
      tl.kill()
      endIntro()
    }
  }, [])

  if (done) return null

  return (
    <div
      ref={rootRef}
      onClick={skipIntro}
      className="fixed inset-0 flex cursor-pointer flex-col items-center justify-center gap-12 overflow-hidden bg-bg"
      style={{ zIndex: 90 }}
    >
      {/* cinematic light + vignette */}
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse 60% 52% at 50% 40%, color-mix(in oklab, var(--color-accent) 7%, transparent), transparent 70%)' }} />
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 42%, rgba(0,0,0,0.78) 100%)' }} />
      <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-accent" />

      {/* the gantry: brand panel + connecting bar + five light pods */}
      <div data-gantry className="relative z-[2] flex flex-col items-center will-change-transform">
        {/* top panel — the No.28, in the F1-logo position */}
        <div
          className="mb-5 rounded-md px-9 py-2.5"
          style={{ background: 'linear-gradient(180deg,#101013,#050506)', boxShadow: '0 8px 22px rgba(0,0,0,0.55)', border: '1px solid rgba(255,255,255,0.06)' }}
        >
          <span className="font-signature text-3xl leading-none tracking-[0.06em] text-accent drop-shadow-[0_0_18px_rgba(238,179,0,0.5)] sm:text-4xl">28</span>
        </div>

        <div className="relative flex items-start gap-3 sm:gap-5">
          {/* connecting gantry bar behind the pods */}
          <div aria-hidden className="absolute inset-x-2 top-[14%] h-2 rounded-full" style={{ background: 'linear-gradient(180deg,#3a3a3e,#0c0c0e)', boxShadow: '0 3px 6px rgba(0,0,0,0.6)' }} />
          {COLUMNS.map((c) => (
            <div
              key={c}
              className="relative flex flex-col gap-2.5 rounded-lg p-2 sm:p-2.5"
              style={{ background: 'linear-gradient(180deg,#1b1b1e,#060607)', boxShadow: '0 12px 26px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.05)' }}
            >
              {ROWS.map((r) => (
                <span
                  key={r}
                  className="relative grid h-11 w-11 place-items-center rounded-full ring-1 ring-black/80 sm:h-14 sm:w-14"
                  style={{ background: 'radial-gradient(circle at 50% 34%, #343438, #0b0b0c 72%)', boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.12), inset 0 -3px 7px rgba(0,0,0,0.85)' }}
                >
                  {/* off LED face */}
                  <span className="absolute inset-[3px] rounded-full" style={{ background: '#161617', backgroundImage: MESH_OFF, backgroundSize: '5px 5px' }} />
                  {/* lit (red) LED face */}
                  <span
                    data-on
                    data-col={c}
                    className="absolute inset-[3px] rounded-full opacity-0"
                    style={{ background: '#e21008', backgroundImage: MESH_ON, backgroundSize: '5px 5px', boxShadow: '0 0 26px 7px rgba(226,20,8,0.72)' }}
                  />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* the line — appears as the lights go out */}
      <div data-go className="relative z-[2] flex flex-col items-center gap-2 text-center opacity-0 will-change-transform">
        <span className="font-signature text-[clamp(2.2rem,8.5vw,5.5rem)] uppercase leading-none tracking-[0.02em] text-accent drop-shadow-[0_0_34px_rgba(238,179,0,0.55)]">
          It&rsquo;s Lights Out
        </span>
        <span className="font-mono text-[clamp(0.72rem,2.2vw,1.1rem)] uppercase tracking-[0.44em] text-silver">
          and away we go
        </span>
      </div>

      {/* the screen goes dark after the lights, then the car crosses it */}
      <div data-dark aria-hidden className="pointer-events-none absolute inset-0 opacity-0" style={{ background: '#010208', zIndex: 3 }} />
      <IntroCarLayer />

      <span data-skip-hint aria-hidden className="absolute bottom-8 z-[2] font-mono text-[0.6rem] uppercase tracking-[0.3em] text-muted">
        click to skip
      </span>
    </div>
  )
}
