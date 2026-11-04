import gsap from 'gsap'
import type { CarScene } from './rb22-transition-scene'
import { createEngineSound } from './intro-engine-sound'
import { makeSmokeCloud } from './smoke-cloud-texture'

// The car is the live RB22 from the route transition (rb22-transition-scene.ts). If WebGL is unavailable, the model is slow
// to arrive or the visitor asked to save data, the baked LED-grid render crosses the screen instead.
const CAR_SRC = '/media/dot-matrix/rb22-dot-matrix-alpha.webp'
const CAR_MODEL = '/models/rb22.glb'
// The rear axle is turned at about 11,000 rpm, drawn by the scene as a motion-blur disc.
const WHEELSPIN = (11000 * 2 * Math.PI) / 60
/** The pass is quick on purpose: the car only crosses the dark screen, it never stops. */
export const PASS_SECONDS = 0.9
/** How long the intro will wait for the 3D car before it sends the poster across instead. */
export const CAR_WAIT_MS = 1500
const PUFFS = 6
// Entry and exit of the car's centre, along its own axis (top-right to bottom-left), as the route transition does.
const FROM = { x: 90, y: -35, scale: 0.85 }
const TO = { x: -98, y: 58, scale: 1.2 }

/** Markup for the car layer: smoke under the car, the car (3D canvas and the poster fallback) above it. */
export function IntroCarLayer() {
  return (
    <>
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ zIndex: 4 }}>
        {Array.from({ length: PUFFS }, (_, i) => (
          <span
            key={i}
            data-intro-puff
            className="absolute left-0 top-0 blur-[3px]"
            style={{ width: `${22 + (i % 3) * 6}vh`, height: `${22 + (i % 3) * 6}vh`, opacity: 0, visibility: 'hidden', backgroundSize: '100% 100%' }}
          />
        ))}
      </div>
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
          <canvas data-intro-canvas className="absolute inset-0 h-full w-full" style={{ visibility: 'hidden' }} />
        </div>
      </div>
    </>
  )
}

export interface IntroCarPass {
  /** Settles once the 3D car is ready (or has failed to load); never rejects. */
  ready: Promise<void>
  /** Adds the pass (car, smoke, engine sound) to `tl` at `label`. */
  addTo(tl: gsap.core.Timeline, label: string): void
  /** Stops everything and frees the scene, audio and tweens. Safe to call more than once. */
  dispose(): void
}

/** Wires the car layer inside `root` (rendered by `IntroCarLayer`) into the race-start intro. */
export function createIntroCarPass(root: HTMLElement): IntroCarPass {
  const wrap = root.querySelector<HTMLElement>('[data-intro-car]')!
  const canvas = root.querySelector<HTMLCanvasElement>('[data-intro-canvas]')!
  const poster = root.querySelector<HTMLImageElement>('[data-intro-poster]')!
  const puffs = Array.from(root.querySelectorAll<HTMLElement>('[data-intro-puff]'))
  const sound = createEngineSound()
  const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)

  let scene: CarScene | null = null
  let smokeTl: gsap.core.Timeline | null = null
  let disposed = false

  const tick = (_time: number, deltaMs: number) => scene?.render(Math.min(deltaMs, 50) / 1000)
  const onResize = () => scene?.resize()
  window.addEventListener('resize', onResize)

  const ready: Promise<void> = saveData
    ? Promise.resolve()
    : import('./rb22-transition-scene')
        .then((m) => m.createCarScene(canvas, CAR_MODEL))
        .then((s) => {
          if (disposed) return s.dispose()
          scene = s
          s.render(0)
          canvas.style.visibility = 'visible'
        })
        .catch(() => {})

  /** Puffs left on the track behind the car, placed along its path where its rear tyres have just been. */
  const buildSmoke = (current: CarScene): gsap.core.Timeline => {
    const tl = gsap.timeline()
    const ease = gsap.parseEase('power1.in')
    const anchors = current.rearSmokeAnchors()
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    const rear = anchors.points.reduce((a, p) => ({ x: a.x + p.x / anchors.points.length, y: a.y + p.y / anchors.points.length }), { x: 0, y: 0 })
    const behind = anchors.behind
    const behindLen = Math.hypot(behind.x * width, behind.y * height) || 1
    const dirX = (behind.x * width) / behindLen
    const dirY = (behind.y * height) / behindLen
    const cx = window.innerWidth / 2
    const cy = window.innerHeight / 2
    puffs.forEach((puff, i) => {
      const at = 0.12 + (i / PUFFS) * (PASS_SECONDS * 0.7)
      const p = ease(at / PASS_SECONDS)
      const scale = FROM.scale + (TO.scale - FROM.scale) * p
      const x = cx + ((FROM.x + (TO.x - FROM.x) * p) * window.innerWidth) / 100 + (rear.x - 0.5) * width * scale
      const y = cy + ((FROM.y + (TO.y - FROM.y) * p) * window.innerHeight) / 100 + (rear.y - 0.5) * height * scale
      const drift = window.innerHeight * (0.12 + 0.12 * Math.random())
      tl.fromTo(
        puff,
        { xPercent: -50, yPercent: -50, x, y, scale: 0.4, rotation: Math.random() * 360, autoAlpha: 0 },
        { scale: 0.9, autoAlpha: 0.5, duration: 0.12, ease: 'power2.out' },
        at,
      ).to(puff, { x: x + dirX * drift, y: y + dirY * drift, scale: 2, autoAlpha: 0, duration: 0.55, ease: 'power1.out' }, at + 0.12)
    })
    return tl
  }

  return {
    ready,
    addTo(tl, label) {
      const clouds = [makeSmokeCloud(), makeSmokeCloud(), makeSmokeCloud()].map((url) => `url(${url})`)
      puffs.forEach((puff, i) => {
        puff.style.backgroundImage = clouds[i % clouds.length]
      })
      tl.set(wrap, { autoAlpha: 1, x: `${FROM.x}vw`, y: `${FROM.y}vh`, scale: FROM.scale }, label)
        .add(() => {
          if (disposed) return
          if (scene) {
            Object.assign(scene.drive, { spin: 180, rearSpin: WHEELSPIN, yaw: 0.12 })
            gsap.to(scene.drive, { yaw: -0.12, duration: PASS_SECONDS, ease: 'none' })
            gsap.ticker.add(tick)
            smokeTl = buildSmoke(scene)
          } else {
            poster.src = CAR_SRC
            poster.style.visibility = 'visible'
          }
          sound.pass(PASS_SECONDS)
        }, label)
        .to(wrap, { x: `${TO.x}vw`, y: `${TO.y}vh`, scale: TO.scale, duration: PASS_SECONDS, ease: 'power1.in' }, label)
    },
    dispose() {
      if (disposed) return
      disposed = true
      window.removeEventListener('resize', onResize)
      gsap.ticker.remove(tick)
      smokeTl?.kill()
      gsap.killTweensOf([wrap, ...puffs])
      if (scene) gsap.killTweensOf(scene.drive)
      sound.stop()
      scene?.dispose()
      scene = null
    },
  }
}
