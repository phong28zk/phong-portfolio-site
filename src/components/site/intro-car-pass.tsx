import gsap from 'gsap'
import type { BattleScene } from './straight-battle-scene'
import { FINISH_DELTA_LABEL } from './battle-shot-director'
import { createEngineSound } from './intro-engine-sound'
import type { EngineSound } from './intro-engine-sound'

// After the lights go out the screen shows a night-time photo finish, two cars crossing the line in slow motion (straight-battle-scene.ts).
// If WebGL is unavailable, the models are slow to arrive or the visitor asked to save data, the baked LED-grid render of
// the RB22 crosses the screen instead.
const CAR_SRC = '/media/dot-matrix/rb22-dot-matrix-alpha.webp'
const BATTLE_MODELS = { rb16b: '/models/rb16b.glb', w11: '/models/w11.glb' }
/** How long the poster fallback takes to cross: quick on purpose, it never stops. */
const POSTER_SECONDS = 0.9
/** How long the intro will wait for the 3D shot before it sends the poster across instead. */
export const CAR_WAIT_MS = 3000
// Entry and exit of the poster's centre, along its own axis (top-right to bottom-left).
const FROM = { x: 90, y: -35, scale: 0.85 }
const TO = { x: -98, y: 58, scale: 1.2 }

/** Markup for the car layer: the live photo finish (a full-screen canvas), its timing overlay, and the poster fallback above the dark screen. */
export function IntroCarLayer() {
  return (
    <>
      <div data-intro-battle aria-hidden className="pointer-events-none absolute inset-0" style={{ zIndex: 5, opacity: 0, visibility: 'hidden' }} />
      <span
        data-intro-delta
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-[16%] text-center font-mono text-[clamp(0.9rem,2.6vw,1.5rem)] tracking-[0.12em] text-accent"
        style={{ zIndex: 6, opacity: 0, visibility: 'hidden' }}
      >
        {FINISH_DELTA_LABEL}
      </span>
      <div
        data-intro-car
        aria-hidden
        className="pointer-events-none absolute inset-0 flex items-center justify-center will-change-transform"
        style={{ zIndex: 5, opacity: 0, visibility: 'hidden' }}
      >
        <div className="relative aspect-[2/1] w-[min(98vw,150vh,1600px)] min-w-[360px]">
          <img
            data-intro-poster
            alt=""
            width={1714}
            height={918}
            decoding="async"
            draggable={false}
            className="absolute left-[17%] top-1/2 block h-auto w-[66%] -translate-y-1/2 select-none"
            style={{ visibility: 'hidden' }}
          />
        </div>
      </div>
    </>
  )
}

export interface IntroCarPass {
  /** The intro's sound: the start-light clacks and the engines. The pass owns it and releases it in `dispose`. */
  sound: EngineSound
  /** Settles once the 3D shot is ready (or has failed to load); never rejects. */
  ready: Promise<void>
  /** Adds the pass (picture and engine sound) to `tl` at time `at`, and returns how long it lasts, in seconds. */
  addTo(tl: gsap.core.Timeline, at: number): number
  /** Stops everything and frees the scene, audio and tweens. Safe to call more than once. */
  dispose(): void
}

/** Wires the car layer inside `root` (rendered by `IntroCarLayer`) into the race-start intro. */
export function createIntroCarPass(root: HTMLElement): IntroCarPass {
  const wrap = root.querySelector<HTMLElement>('[data-intro-car]')!
  const stage = root.querySelector<HTMLElement>('[data-intro-battle]')!
  // Each pass draws on a canvas of its own: a scene that is disposed (React's dev double-mount, a slow load that lost the
  // race) loses its WebGL context, and on a shared canvas that would take the live scene's context with it.
  const canvas = document.createElement('canvas')
  canvas.className = 'absolute inset-0 h-full w-full'
  stage.appendChild(canvas)
  const delta = root.querySelector<HTMLElement>('[data-intro-delta]')!
  const poster = root.querySelector<HTMLImageElement>('[data-intro-poster]')!
  const sound = createEngineSound()
  const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)

  let scene: BattleScene | null = null
  let battleSeconds = 0
  let disposed = false

  const tick = (_time: number, deltaMs: number) => scene?.render(Math.min(deltaMs, 50) / 1000)
  const onResize = () => scene?.resize()
  window.addEventListener('resize', onResize)

  const ready: Promise<void> = saveData
    ? Promise.resolve()
    : import('./straight-battle-scene')
        .then(async (m) => {
          const s = await m.createBattleScene(canvas, BATTLE_MODELS)
          battleSeconds = m.BATTLE_SECONDS
          return s
        })
        .then((s) => {
          if (disposed) return s.dispose()
          scene = s
        })
        .catch(() => {})

  return {
    sound,
    ready,
    addTo(tl, at) {
      if (scene) {
        const shot = scene
        tl.set(stage, { visibility: 'visible' }, at)
          .add(() => {
            if (disposed) return
            shot.render(0)
            gsap.ticker.add(tick)
            sound.battle(battleSeconds, shot.soundAt)
          }, at)
          .to(stage, { opacity: 1, duration: 0.3, ease: 'power1.out' }, at)
          .to(shot.drive, { progress: 1, duration: battleSeconds, ease: 'none' }, at)
          // the photo-finish margin, over the fade at the end
          .to(delta, { autoAlpha: 1, duration: 0.1, ease: 'none' }, at + battleSeconds - 0.3)
        return battleSeconds
      }
      tl.set(wrap, { autoAlpha: 1, x: `${FROM.x}vw`, y: `${FROM.y}vh`, scale: FROM.scale }, at)
        .add(() => {
          if (disposed) return
          poster.src = CAR_SRC
          poster.style.visibility = 'visible'
          sound.pass(POSTER_SECONDS)
        }, at)
        .to(wrap, { x: `${TO.x}vw`, y: `${TO.y}vh`, scale: TO.scale, duration: POSTER_SECONDS, ease: 'power1.in' }, at)
      return POSTER_SECONDS
    },
    dispose() {
      if (disposed) return
      disposed = true
      window.removeEventListener('resize', onResize)
      gsap.ticker.remove(tick)
      gsap.killTweensOf([wrap, stage, delta])
      if (scene) gsap.killTweensOf(scene.drive)
      sound.stop()
      scene?.dispose()
      scene = null
      canvas.remove()
    },
  }
}
