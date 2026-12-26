import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { RaceNumber28 } from './race-number-28'
import { CAR_WAIT_MS, createIntroCarPass, IntroCarLayer } from './intro-car-pass'
import type { IntroCarPass } from './intro-car-pass'
import { IntroRotatePrompt, isPhonePortrait } from './intro-rotate-prompt'
import { IntroStartSheet } from './intro-start-sheet'
import { audioLocked, siteAudio } from './site-audio'

const COLUMNS = [0, 1, 2, 3, 4]
/** Seconds between one column of start lights coming on and the next. */
const LIGHT_STEP = 0.75
const ROWS = [0, 1]

// LED-mesh dot texture for the lamp faces (the F1 light-panel look).
const MESH_OFF = 'radial-gradient(circle, rgba(6,23,61,0.7) 1.1px, transparent 1.5px)'
const MESH_ON = 'radial-gradient(circle, rgba(120,0,0,0.65) 1.1px, transparent 1.5px)'
const HAIRLINE = '1px solid rgba(255,255,255,0.62)'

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
 * drafted light pods (two LED lamps each) on the blueprint sheet illuminate red
 * one column at a time at a deliberate 0.75s cadence, hold, then all go out
 * together. The sheet wipes to deep blue, the live photo finish (two cars, slow
 * motion, with engine sound) plays, and the curtain then lifts to reveal the
 * site. The 3D scene loads while the lights run.
 * Skippable by click. No-op under reduced motion / replay.
 */
export function RaceStartIntro() {
  const rootRef = useRef<HTMLDivElement>(null)
  const carPassRef = useRef<IntroCarPass | null>(null)
  const [done, setDone] = useState(false)
  // Browsers keep sound locked until the visitor's first click or key press, and no page can lift that on its own. While
  // it is locked a start sheet waits for a press, so that press both unlocks sound and starts the lights.
  const [gated, setGated] = useState(false)
  const startRef = useRef<(() => void) | null>(null)
  // A phone held upright is first asked to turn sideways; the start logic waits in the ref until that prompt is done.
  const [rotating, setRotating] = useState(false)
  const afterRotateRef = useRef<(() => void) | null>(null)

  // The intro owns a 3D scene and an audio context while it runs; this frees them wherever it ends.
  const endIntro = () => {
    carPassRef.current?.dispose()
    carPassRef.current = null
    delete document.documentElement.dataset.intro
    window.dispatchEvent(new Event(INTRO_END_EVENT))
  }

  const skipIntro = () => {
    // While the rotate prompt or the start sheet waits it owns every click; the intro cannot be skipped before it has
    // started.
    if (rotating || gated) return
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
      // a beat on the line, then the sheet wipes to deep blue
      .to([gantry, go, skipHint], { scale: 1.08, autoAlpha: 0, duration: 0.35, ease: 'power2.in' }, 'out+=0.55')
      .to(dark, { autoAlpha: 1, duration: 0.35, ease: 'power2.in' }, 'out+=0.55')
      // hold on the blue only if the shot is not ready yet (capped; the poster crosses instead if it never comes). Then the
      // pass is added to the timeline from here, as its length depends on which of the two is shown.
      .add(() => {
        tl.pause()
        void Promise.race([carPass.ready, new Promise((resolve) => globalThis.setTimeout(resolve, CAR_WAIT_MS))]).then(() => {
          if (killed) return
          const at = tl.time() + 0.05
          const seconds = carPass.addTo(tl, at)
          // the photo finish has faded to black: lift the curtain
          tl.to(root, { yPercent: -100, duration: 0.7, ease: 'expo.inOut' }, at + seconds - 0.1)
          tl.resume()
        })
      }, 'out+=0.9')
      // keeps the timeline open past the pause above, so it cannot complete before the pass has been added
      .to({}, { duration: 0.1 }, 'out+=0.95')

    const start = () => {
      markIntroPlayed()
      tl.play(0)
    }
    // Called by the start sheet inside the visitor's press: unlock sound, then run the lights.
    const startFromPress = () => {
      startRef.current = null
      void siteAudio()?.resume()
      start()
    }
    // Asked only once the screen is ready to start, so a tap on the rotate prompt that unlocked sound skips the sheet.
    const begin = () => {
      if (audioLocked()) {
        startRef.current = startFromPress
        setGated(true)
      } else {
        frameId = window.requestAnimationFrame(start)
      }
    }
    if (isPhonePortrait()) {
      afterRotateRef.current = begin
      setRotating(true)
    } else {
      begin()
    }

    return () => {
      killed = true
      startRef.current = null
      afterRotateRef.current = null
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
      className="fixed inset-0 flex cursor-pointer flex-col items-center justify-center gap-12 overflow-hidden bg-bg [@media(max-height:500px)]:gap-4"
      style={{ zIndex: 90 }}
    >
      {/* blueprint sheet: paper grid, frame, title block */}
      <div aria-hidden className="bg-blueprint-paper pointer-events-none absolute inset-0" />
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 50%, rgba(3,12,32,0.6) 100%)' }} />
      <div aria-hidden className="pointer-events-none absolute inset-3 border border-line-strong sm:inset-5" />
      <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-accent" />
      <span aria-hidden className="pointer-events-none absolute right-6 top-6 z-[2] font-mono text-[0.6rem] uppercase tracking-[0.14em] text-muted/80 sm:right-9 sm:top-9">
        DWG TNP-28 &middot; RACE START &middot; T-5
      </span>

      {/* the gantry: brand plate + connecting bar + five light pods */}
      <div data-gantry className="relative z-[2] flex flex-col items-center will-change-transform">
        {/* top panel: the No.28, in the F1-logo position */}
        <div className="mb-5 [@media(max-height:500px)]:mb-2">
          <RaceNumber28 variant="plate" className="h-12 w-auto sm:h-14 [@media(max-height:500px)]:h-8" />
        </div>

        <div className="relative flex items-start gap-3 sm:gap-5 [@media(max-height:500px)]:gap-3">
          {/* connecting gantry bar behind the pods */}
          <div aria-hidden className="absolute inset-x-2 top-[14%] h-2 rounded-full" style={{ background: 'var(--color-deep)', border: HAIRLINE }} />
          {COLUMNS.map((c) => (
            <div key={c} className="relative flex flex-col gap-2.5 rounded-lg p-2 sm:p-2.5 [@media(max-height:500px)]:gap-1.5 [@media(max-height:500px)]:p-1.5" style={{ background: 'var(--color-deep)', border: HAIRLINE }}>
              {ROWS.map((r) => (
                <span key={r} className="relative grid h-11 w-11 place-items-center rounded-full sm:h-14 sm:w-14 [@media(max-height:500px)]:h-9 [@media(max-height:500px)]:w-9" style={{ background: 'var(--color-bg)', border: HAIRLINE }}>
                  {/* off LED face */}
                  <span className="absolute inset-[3px] rounded-full" style={{ background: '#0a1d48', backgroundImage: MESH_OFF, backgroundSize: '5px 5px' }} />
                  {/* lit (red) LED face: the one saturated colour on the sheet */}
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

        {/* dimension line across the pods */}
        <div aria-hidden className="mt-4 [@media(max-height:500px)]:mt-2 flex w-full items-center gap-2 font-mono text-[0.6rem] uppercase tracking-[0.14em] text-muted">
          <span className="h-3 w-px bg-line-strong" />
          <span className="h-px flex-1 bg-line-strong" />
          <span>5 &times; 2 LED &middot; pitch 64</span>
          <span className="h-px flex-1 bg-line-strong" />
          <span className="h-3 w-px bg-line-strong" />
        </div>
      </div>

      {/* the line — appears as the lights go out */}
      <div data-go className="relative z-[2] flex flex-col items-center gap-2 text-center opacity-0 will-change-transform">
        <span className="font-signature text-[clamp(2.4rem,9.4vw,6rem)] uppercase leading-none tracking-[-0.01em] text-accent [@media(max-height:500px)]:text-[clamp(2.4rem,9.4vw,3.2rem)]">
          It&rsquo;s Lights Out
        </span>
        <span className="font-mono text-[clamp(0.8rem,2.4vw,1.2rem)] tracking-[0.08em] text-silver">{'// and away we go'}</span>
      </div>

      {/* the sheet wipes to deep blue after the lights, then the photo finish plays */}
      <div data-dark aria-hidden className="pointer-events-none absolute inset-0 opacity-0" style={{ background: 'var(--color-deep)', zIndex: 3 }} />
      <IntroCarLayer />

      {rotating && (
        <IntroRotatePrompt
          onDone={() => {
            // Inside the tap when the button was used, so sound is unlocked for a start that needs no sheet.
            void siteAudio()?.resume()
            setRotating(false)
            afterRotateRef.current?.()
            afterRotateRef.current = null
          }}
        />
      )}

      {/* waits here while sound is locked: the press that starts the lights also turns sound on */}
      {gated && (
        <IntroStartSheet
          onStart={() => {
            startRef.current?.()
            startRef.current = null
          }}
          onDone={() => setGated(false)}
        />
      )}

      <span data-skip-hint aria-hidden className="absolute bottom-8 z-[2] font-mono text-[0.6rem] uppercase tracking-[0.3em] text-muted" style={{ visibility: rotating || gated ? 'hidden' : undefined }}>
        click to skip
      </span>
    </div>
  )
}
