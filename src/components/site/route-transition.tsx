import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { useRouter } from '@tanstack/react-router'
import { driver } from '../../content/driver'
import { RaceNumber28 } from './race-number-28'
import type { CarScene, PitLaneMarkings } from './rb22-transition-scene'
import { PitLaneMarkingsLayer } from './pit-lane-markings'
import { INTRO_END_EVENT } from './race-start-intro'
import { createPitEngineSound } from './pit-engine-sound'
import { makeTyreSmokePuff } from './smoke-cloud-texture'
import { LAUNCH_AT, REV_AT, SWAP_AT, SWAP_LEN, getPitStopSettings, pickCompound, registerPitStop } from './pit-stop-controller'
import { TYRE_COMPOUND_INFO } from './tyre-compound'
import { refreshWeather } from './tyre-weather'

// Convex hull of the TNP28 logo (public/media/tnp28-logo.svg), normalised to its viewBox (0..1); aspect = height / width.
// Both come from `npm run build:brand`.
// A convex polygon is the one shape that, scaled from an interior point, clears
// the whole viewport — letterforms / the raw logo strokes never can (their
// counters, the open letter bottoms and the screen corners stay filled and only
// magnify with scale). This hull is the logo's "zone": an angular slanted banner
// that reads as the brand silhouette and swallows the screen cleanly.
const LOGO_ASPECT = 120 / 537.23
// Size-independent first-render viewport (SSR + hydration); replaced on mount.
const SSR_VIEWPORT = { w: 1920, h: 1080 } as const
// The car is the live RB22 (src/components/site/rb22-transition-scene.ts). Until it has
// loaded, or when WebGL is unavailable, the LED-grid render baked by
// scripts/build-dot-matrix.mjs (transparent WebP, 1714x918) stands in for it.
const CAR_SRC = '/media/dot-matrix/rb22-dot-matrix-alpha.webp'
const CAR_MODEL = '/models/rb22.glb'
// Launch wheelspin: the driven rear axle is turned at about 11,000 rpm (the engine range of a launch)
// while the fronts are still rolling slowly, which is what pushes the car away and burns the tyres.
const LAUNCH_RPM = 11000
const LAUNCH_WHEELSPIN = (LAUNCH_RPM * 2 * Math.PI) / 60
// A wheel is about 4% of the car's on-screen length in radius (0.35 m on a 5.5 m car, the car filling the canvas width),
// so car speed in px/s divided by that radius is how fast its wheels roll, in rad/s.
const WHEEL_RADIUS_PER_CAR_WIDTH = 0.041
const MAX_ROLLING_SPIN = 2500
// Front wheel speed (rad/s) while the rears rev against the brakes, and once the car hooks up and goes.
const FRONT_GRIP_REV = 35
const FRONT_GRIP_LAUNCH = 150
// Where the rear contact patches sit in the canvas (fractions) if the 3D scene is not loaded; "behind" points up-right.
const FALLBACK_SMOKE = { points: [{ x: 0.64, y: 0.5 }, { x: 0.72, y: 0.4 }], behind: { x: 0.7, y: -0.5 } }
// The parked car's centre sits this far below the viewport centre (vh), matching the dive tween.
const CAR_REST_Y_VH = 8
const TYRE_PUFFS = 30

const LOGO_HULL: ReadonlyArray<readonly [number, number]> = [
  [0.0016, 0.0833], [0.6351, 0], [1, 0], [0.871, 1], [0.5062, 1], [0.0491, 0.9167], [0.0016, 0.221],
]

/**
 * Pit-stop wipe between routes. On navigation an anthracite curtain sweeps up,
 * then a pit-stop beat plays inside it:
 *   - a `PIT STOP` header + live stopwatch counts up to a 2.0–2.5s stop time,
 *   - the No.28 (gold) rises from below on a back layer,
 *   - the cut-out car dives into the box (top-right) sitting a touch low so
 *     the 28 reads, is jacked up while the four worn Soft tyres come off and
 *     fresh Soft or Hard ones go on (3D car only; see `pit-stop-controller.ts` for
 *     the timing and `/pit-lab` to preview it), then launches out nose-first to
 *     bottom-left while accent smoke billows from its rear (upper-right),
 *   - the brand sign-off then lands: a accent panel with the TNP28 logo. It pops
 *     in with the real black logo on top for a short solid beat; that layer then
 *     hides so the logo strokes become transparent windows (the new page peeks
 *     through the mark).
 *   - the reveal: a SOLID convex banner — the logo's hull — grows from the exact
 *     viewport centre and swallows the whole accent, so the NEW PAGE (mounted on
 *     a lower z, behind) is revealed cleanly at 100%. A convex hull is used
 *     because the logo's own strokes can never clear the gold (their negative
 *     space + the corners only magnify with scale); a convex shape scaled from an
 *     interior point covers everything the instant it passes the corners.
 * The car sits on a higher z-layer than the number, overlapping it at centre.
 * Driven by onBeforeNavigate. No-op under reduced motion; never on first load.
 */
export function RouteTransition() {
  const router = useRouter()
  const panelRef = useRef<HTMLDivElement>(null)
  const numberRef = useRef<HTMLDivElement>(null)
  const carRef = useRef<HTMLDivElement>(null)
  const carCanvasRef = useRef<HTMLCanvasElement>(null)
  const carImgRef = useRef<HTMLImageElement>(null)
  // The live 3D car; null until three.js and the model have loaded (idle time).
  const sceneRef = useRef<CarScene | null>(null)
  // Pit lane lines projected by the 3D scene (null until it has loaded; the stand-in image has none).
  const [lane, setLane] = useState<PitLaneMarkings | null>(null)
  // The knockout reveal layer (SVG) sits on its own fixed surface just ABOVE
  // the dark panel (same z, later in DOM). The dark panel shows through the
  // holes for the "solid" beat; once it fades, the new page (lower z, mounted
  // behind) shows through instead — a seamless backdrop swap.
  const knockoutRef = useRef<HTMLDivElement>(null)
  // The convex banner polygon inside the SVG mask. It starts collapsed (scale 0)
  // and grows from the viewport centre to swallow the panel for the reveal.
  const koGroupRef = useRef<SVGPolygonElement>(null)
  // Real black logo that sits over the accent panel for the short "solid" beat.
  const solidLogoRef = useRef<SVGImageElement>(null)
  // Holds the in-flight timeline so a rapid re-navigation can kill it before
  // starting a new one — guarantees no layer ever gets stranded visible.
  const tlRef = useRef<gsap.core.Timeline | null>(null)

  // Actual viewport pixel dimensions drive the SVG viewBox so 1 user-unit = 1 px.
  // This eliminates `preserveAspectRatio="slice"` distortion on narrow portrait
  // phones. The first render (server AND client hydration) must be identical, so
  // it uses a fixed placeholder size; the mount effect swaps in the real window
  // size before any navigation can play. The SVG is always rendered, so the GSAP
  // effect sees attached refs on mount and the same elements persist after the
  // resize re-render (the layer is hidden until a transition plays).
  const [vp, setVp] = useState<{ w: number; h: number }>(SSR_VIEWPORT)

  useEffect(() => {
    const update = () => setVp({ w: window.innerWidth, h: window.innerHeight })
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  // Once the page is idle, decode the stand-in image and load the live 3D car
  // (three.js is a separate chunk, fetched only here), so the first navigation
  // finds both ready instead of popping in. Skipped under reduced motion, where
  // the transition never plays. If the 3D car fails to load, the image stays.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let cancelled = false
    const warm = () => {
      void refreshWeather() // so the first pit stop already knows whether to fit slicks or rain tyres
      const img = new Image()
      img.src = CAR_SRC
      img.decode().catch(() => {})
      const canvas = carCanvasRef.current
      if (!canvas) return
      import('./rb22-transition-scene')
        .then((m) => m.createCarScene(canvas, CAR_MODEL))
        .then((scene) => {
          if (cancelled) return scene.dispose()
          sceneRef.current = scene
          setLane(scene.pitLaneMarkings())
          if (carImgRef.current) carImgRef.current.style.visibility = 'hidden'
          canvas.style.visibility = 'visible'
        })
        .catch(() => {})
    }
    // While the race-start intro runs it has its own 3D car on screen; loading a second copy of the model
    // at the same time would only slow it down, so wait for it to finish.
    const warmWhenIntroDone = () => {
      if (document.documentElement.dataset.intro === 'running') {
        window.addEventListener(INTRO_END_EVENT, warm, { once: true })
        return
      }
      warm()
    }
    const onResize = () => sceneRef.current?.resize()
    window.addEventListener('resize', onResize)
    let cancelIdle: () => void
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(warmWhenIntroDone, { timeout: 4000 })
      cancelIdle = () => window.cancelIdleCallback(id)
    } else {
      const id = globalThis.setTimeout(warmWhenIntroDone, 1500)
      cancelIdle = () => globalThis.clearTimeout(id)
    }
    return () => {
      cancelled = true
      cancelIdle()
      window.removeEventListener(INTRO_END_EVENT, warm)
      window.removeEventListener('resize', onResize)
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const panel = panelRef.current
    const number = numberRef.current
    const car = carRef.current
    const knockout = knockoutRef.current
    const koGroup = koGroupRef.current
    const solidLogo = solidLogoRef.current
    if (!panel || !number || !car || !knockout || !koGroup || !solidLogo) return

    const q = gsap.utils.selector(panel)
    const smoke = q('[data-smoke]')
    const smokeExit = q('[data-smoke-exit]')
    const tyreSmoke = q('[data-tyre-smoke]')
    const header = q('[data-header]')[0]
    const timer = q('[data-timer]')[0]
    const chip = q('[data-compound]')[0]
    const chipTo = q('[data-compound-to]')[0]
    // The compound the tyres being fitted in the current run have (null before any run).
    let runCompound: keyof typeof TYRE_COMPOUND_INFO | null = null
    // A handful of different wisps, shared out among the puffs.
    const wisps = Array.from({ length: 5 }, () => `url(${makeTyreSmokePuff()})`)
    tyreSmoke.forEach((puff, i) => {
      puff.style.backgroundImage = wisps[i % wisps.length]
    })

    // Front-axle grip: how fast the front wheels turn on top of the car's own rolling speed. It creeps up while the
    // rears rev against the brakes and hooks up at the launch, so the front wheels join in instead of standing still.
    const frontGrip = { v: 0 }
    let lastCar: { x: number; y: number } | null = null

    // Draws the 3D car every GSAP tick while a transition runs (the context is idle otherwise). All four wheels roll at
    // the car's real on-screen speed (so they turn fast through the dive, wind down as it stops and spin up as it leaves),
    // the front grip above lifts the fronts, and the rears get their extra wheelspin from `drive.rearSpin`.
    const tick = (_time: number, deltaMs: number) => {
      const scene = sceneRef.current
      if (!scene) return
      // Timeline time, not wall-clock time: paused or in slow motion (the preview page does both) the wheels follow.
      const tl = tlRef.current
      const dt = (Math.min(deltaMs, 50) / 1000) * (tl && !tl.paused() ? tl.timeScale() : 0)
      // The element's real transform (px), whatever units the tweens use.
      const { e: x, f: y, a, b } = new DOMMatrixReadOnly(getComputedStyle(car).transform)
      const carScale = Math.hypot(a, b) || 1
      const width = carCanvasRef.current?.clientWidth || window.innerWidth
      const speed = lastCar && dt > 0 ? Math.hypot(x - lastCar.x, y - lastCar.y) / dt : 0
      lastCar = { x, y }
      const rolling = speed / (WHEEL_RADIUS_PER_CAR_WIDTH * width * carScale)
      scene.drive.spin = Math.min(Math.max(rolling, frontGrip.v), MAX_ROLLING_SPIN)
      scene.render(dt)
    }
    const stopTick = () => gsap.ticker.remove(tick)
    // The RB22's engine, laid out on the same clock as the timeline below (it does not follow a pause or a scrub).
    const pitSound = createPitEngineSound()

    const play = () => {
      // Kill any in-flight timeline + tweens, then hard-reset BOTH the panel
      // and the knockout layer to fully hidden BEFORE building the new run. A
      // rapid re-navigation can interrupt mid-flight, so this is the invariant
      // that prevents either surface from being left stuck over the page.
      tlRef.current?.kill()
      stopTick()
      const scene = sceneRef.current
      if (scene) gsap.killTweensOf(scene.drive)
      gsap.killTweensOf(frontGrip)
      frontGrip.v = 0
      gsap.killTweensOf([panel, number, car, header, chip, knockout, koGroup, solidLogo, ...smoke, ...smokeExit, ...tyreSmoke])
      // Tyres for this stop: the worn Softs on the car come off, fresh ones of this compound go on.
      runCompound = pickCompound()
      if (scene) {
        scene.prepareTyres(runCompound)
        scene.drive.swap = 0
      }
      if (chipTo) {
        chipTo.textContent = TYRE_COMPOUND_INFO[runCompound].label
        chipTo.style.color = TYRE_COMPOUND_INFO[runCompound].css
      }
      // Banner geometry from real px: a hull box this wide, centred, plus the
      // scale that grows it past the screen corners (+margin) for a 100% clear.
      const cx = window.innerWidth / 2
      const cy = window.innerHeight / 2
      const bannerH = Math.min(window.innerWidth * 0.6, 760) * LOGO_ASPECT
      const swallowScale = (Math.hypot(window.innerWidth, window.innerHeight) / bannerH) * 1.6
      gsap.set(panel, { autoAlpha: 0, yPercent: 100 })
      gsap.set(knockout, { autoAlpha: 0, scale: 1 })
      gsap.set(koGroup, { scale: 0, svgOrigin: `${cx} ${cy}` })
      gsap.set(solidLogo, { autoAlpha: 0 })
      // A believable F1 stop time, fresh each navigation, drives the stopwatch.
      const stop = 2 + Math.random() * 0.5
      const counter = { v: 0 }
      const renderTime = () => {
        if (timer) timer.textContent = `${counter.v.toFixed(2)}s`
      }
      renderTime()

      // Tyre smoke: puffs spawn on the rear contact patches of the parked car (read from the 3D scene, so they
      // land on the real tyres), swell, then drift backwards and thin out. They stay where the car was when it launches.
      const buildTyreSmoke = () => {
        const smokeTl = gsap.timeline()
        const canvas = carCanvasRef.current
        const width = canvas?.clientWidth || Math.min(window.innerWidth * 0.98, window.innerHeight * 1.5, 1600)
        const height = canvas?.clientHeight || width / 2
        const anchors = scene?.rearSmokeAnchors() ?? FALLBACK_SMOKE
        const left = cx - width / 2
        const top = cy + (window.innerHeight * CAR_REST_Y_VH) / 100 - height / 2
        const behindX = anchors.behind.x * width
        const behindY = anchors.behind.y * height
        const behindLen = Math.hypot(behindX, behindY) || 1
        const dirX = behindX / behindLen
        const dirY = behindY / behindLen
        const vh = window.innerHeight / 100
        const rush = LAUNCH_AT - REV_AT
        tyreSmoke.forEach((puff, i) => {
          const p = anchors.points[i % anchors.points.length]
          const spread = () => (Math.random() - 0.5) * vh * 2.5
          // born right at the tread, a hair behind the contact patch, so it reads as coming off the rubber
          const lead = vh * 4
          const x0 = left + p.x * width + dirX * lead + spread()
          const y0 = top + p.y * height + dirY * lead + spread()
          // the plume thickens as the revs build, and keeps coming a little past the launch
          const progress = i / (TYRE_PUFFS - 1)
          const start = REV_AT + 0.04 + progress * (rush + 0.2) + Math.random() * 0.05
          const peak = 0.4 + 0.25 * progress
          // hot smoke rises while the airflow carries it back, so it curls upward as it drifts
          const back = vh * (7 + 11 * Math.random())
          const rise = vh * (2 + 5 * Math.random())
          const grow = 1.6 + 1.0 * Math.random()
          const life = 0.85 + 0.45 * Math.random()
          smokeTl
            .fromTo(puff, { xPercent: -50, yPercent: -50, x: x0, y: y0, scale: 0.45, rotation: Math.random() * 360, autoAlpha: 0 }, { scale: 0.8, autoAlpha: peak, duration: 0.14, ease: 'power1.out' }, start)
            .to(puff, { x: x0 + dirX * back, y: y0 + dirY * back - rise, scale: grow, rotation: `+=${(Math.random() - 0.5) * 50}`, autoAlpha: 0, duration: life, ease: 'power2.out' }, start + 0.14)
        })
        return smokeTl
      }

      tlRef.current = gsap
        // If interrupted, force EVERY full-screen layer hidden so none linger.
        .timeline({
          onInterrupt: () => {
            gsap.set([panel, knockout, solidLogo, ...tyreSmoke], { autoAlpha: 0 })
            stopTick()
          },
        })
        .add(() => {
          lastCar = null
          if (scene) gsap.ticker.add(tick)
        })
        .set(panel, { autoAlpha: 1, yPercent: 100 })
        .set(header, { autoAlpha: 0, y: -16 })
        .set(chip, { autoAlpha: 0, y: 6 })
        .set(number, { autoAlpha: 0, yPercent: 90, scale: 0.92 })
        .set(car, { autoAlpha: 0, x: '90vw', y: '-35vh', scale: 0.85, rotation: 0 })
        // the car arrives yawed toward the box; its wheels roll at whatever speed it is actually moving
        .add(() => {
          if (scene) Object.assign(scene.drive, { spin: 0, rearSpin: 0, yaw: 0.18, swap: 0 })
        })
        .set([...smoke, ...smokeExit, ...tyreSmoke], { autoAlpha: 0, scale: 0.4 })
        .set(q('[data-lane]'), { autoAlpha: 0 })
        .to(panel, { yPercent: 0, duration: 0.4, ease: 'expo.out' })
        // the pit lane fades up as the panel lands, before the car dives into its box
        .to(q('[data-lane]'), { autoAlpha: 1, duration: 0.3, ease: 'power1.out' }, 0.12)
        // pit-stop header + stopwatch begins
        .to(header, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power3.out' }, 0.12)
        // the clock runs until the car is released
        .to(counter, { v: stop, duration: LAUNCH_AT - 0.2, ease: 'none', onUpdate: renderTime }, 0.2)
        // No.28 rises on the back layer
        .to(number, { autoAlpha: 1, yPercent: 0, scale: 1, duration: 0.5, ease: 'power3.out' }, 0.16)
        // car dives into the box (top-right -> centre, pushed a little low)
        .to(car, { autoAlpha: 1, x: '0vw', y: '8vh', scale: 1, duration: 0.6, ease: 'power3.out' }, 0.2)
        // the car drives in along its own axis: down-left at the slope of its wheelbase on screen

        // the body swings square as the car settles into the box (the wheels wind down with its speed)
        .to(scene?.drive ?? {}, { yaw: 0, duration: 0.6, ease: 'power3.out' }, 0.2)
        // idle exhaust drifts off the rear while parked
        .to(smoke, { autoAlpha: 0.4, scale: 1, duration: 0.5, ease: 'power2.out', stagger: 0.06 }, 0.5)
        // the stop: the car is jacked up a little for the tyre change and dropped back before the rev
        .to(car, { y: '6.6vh', duration: 0.14, ease: 'power2.out' }, SWAP_AT - 0.03)
        .to(car, { y: '8vh', duration: 0.12, ease: 'power2.in' }, SWAP_AT + SWAP_LEN)
        // the four worn Softs come off and the fresh set goes on, the corner nearest the camera first (3D car only)
        .to(scene?.drive ?? {}, { swap: 1, duration: SWAP_LEN, ease: 'none' }, SWAP_AT)
        .to(chip, { autoAlpha: scene ? 1 : 0, y: 0, duration: 0.2, ease: 'power2.out' }, SWAP_AT - 0.05)
        // the rear axle revs against the brakes: wheelspin builds (hidden behind a blur disc once it is too fast to see)
        // while tyre smoke boils off the rear contact patches and is left hanging there as the car launches away
        .to(scene?.drive ?? {}, { rearSpin: LAUNCH_WHEELSPIN, duration: 0.3, ease: 'power2.in' }, REV_AT)
        // the fronts strain along with the rears while the car is held, then hook up at the launch
        .to(frontGrip, { v: FRONT_GRIP_REV, duration: LAUNCH_AT - REV_AT, ease: 'power1.in' }, REV_AT)
        .to(frontGrip, { v: FRONT_GRIP_LAUNCH, duration: 0.25, ease: 'power2.in' }, LAUNCH_AT)
        .add(buildTyreSmoke(), 0)
        // launch out — explosive F1 launch nose-first along the car's own axis (down-left).
        // expo.in slams acceleration hard and the car grows as the nose comes toward the
        // camera, clearing the screen before it fades. The canvas is never filtered.
        .to(car, { x: '-98vw', y: '58vh', scale: 1.2, autoAlpha: 0, duration: 0.4, ease: 'expo.in' }, LAUNCH_AT)
        // the body slews as it launches (the wheels spin up with the car's speed)
        .to(scene?.drive ?? {}, { yaw: -0.12, duration: 0.4, ease: 'expo.in' }, LAUNCH_AT)
        .to(number, { autoAlpha: 0, yPercent: -30, duration: 0.4, ease: 'power2.in' }, LAUNCH_AT + 0.07)
        .to(smoke, { autoAlpha: 0.55, scale: 1.7, duration: 0.5, ease: 'power1.out' }, LAUNCH_AT)
        .to(smokeExit, { autoAlpha: 0.75, scale: 1.3, duration: 0.5, ease: 'power2.out', stagger: 0.08 }, LAUNCH_AT + 0.05)
        // car has cleared. The brand sign-off lands — the accent panel
        // pops in with the real black TNP28 on top (the "solid" beat).
        .to(header, { autoAlpha: 0, y: -10, duration: 0.22, ease: 'power2.in' }, LAUNCH_AT + 0.45)
        .fromTo(
          knockout,
          { autoAlpha: 0, scale: 0.9 },
          { autoAlpha: 1, scale: 1, duration: 0.46, ease: 'expo.out' },
          LAUNCH_AT + 0.53,
        )
        .fromTo(
          solidLogo,
          { autoAlpha: 0 },
          { autoAlpha: 1, duration: 0.2, ease: 'power2.out' },
          LAUNCH_AT + 0.59,
        )
        .to([...smoke, ...smokeExit], { autoAlpha: 0, scale: 2, duration: 0.5, ease: 'power1.out' }, LAUNCH_AT + 0.55)
        // hide the solid logo → the mask's TNP28 strokes become transparent
        // windows (the new page peeks through the mark).
        .to(solidLogo, { autoAlpha: 0, duration: 0.12, ease: 'power1.out' }, LAUNCH_AT + 1.25)
        .to(panel, { autoAlpha: 0, duration: 0.32, ease: 'power2.inOut' }, LAUNCH_AT + 1.27)
        // SWALLOW: the convex banner hull grows from the viewport centre. Being
        // convex with the origin inside it, it clears 100% — no gold bays like
        // the letterforms / raw logo strokes leave.
        .to(koGroup, {
          scale: swallowScale,
          svgOrigin: `${cx} ${cy}`,
          duration: 0.72,
          ease: 'power2.inOut',
        }, LAUNCH_AT + 1.47)
        // banner has swallowed the screen — page already fully shown; a short
        // fade clears the now-invisible surface cleanly.
        .to(knockout, { autoAlpha: 0, duration: 0.18, ease: 'power1.out' }, LAUNCH_AT + 2.17)
        // final guaranteed-hidden state for every full-screen layer + reset the
        // banner to collapsed so the next navigation starts clean.
        .set([panel, knockout, solidLogo], { autoAlpha: 0 })
        .set(knockout, { scale: 1 })
        .set(koGroup, { scale: 0 })
        .add(stopTick)
      tlRef.current.timeScale(getPitStopSettings().timeScale)
      pitSound.play(getPitStopSettings().timeScale)
    }

    const unsubscribe = router.subscribe('onBeforeNavigate', () => play())
    // What the preview page (`/pit-lab`) drives: replay without navigating, pause, scrub, slow motion.
    const unregister = registerPitStop({
      replay: () => play(),
      setPaused: (paused) => {
        tlRef.current?.paused(paused)
        if (paused) pitSound.stop()
      },
      seek: (time) => {
        const tl = tlRef.current
        if (!tl) return
        // A finished run has stopped the render loop; scrubbing needs it back.
        if (sceneRef.current) {
          gsap.ticker.remove(tick)
          gsap.ticker.add(tick)
        }
        pitSound.stop()
        tl.pause().time(Math.min(Math.max(time, 0), tl.duration()))
      },
      stop: () => {
        const tl = tlRef.current
        if (!tl) return
        pitSound.stop()
        tl.pause().progress(1)
        stopTick()
      },
      applyTimeScale: () => {
        tlRef.current?.timeScale(getPitStopSettings().timeScale)
      },
      status: () => {
        const tl = tlRef.current
        return {
          hasScene: !!sceneRef.current,
          hasRun: !!tl,
          paused: tl?.paused() ?? false,
          playing: !!tl && !tl.paused() && tl.progress() < 1,
          time: tl?.time() ?? 0,
          duration: tl?.duration() ?? 0,
          compound: runCompound,
        }
      },
    })
    return () => {
      unsubscribe()
      unregister()
      stopTick()
      pitSound.stop()
    }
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
      <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-accent" />
      <span aria-hidden className="absolute left-8 top-8 h-12 w-12 border-l border-t border-accent/70" />
      <span aria-hidden className="absolute bottom-8 right-8 h-12 w-12 border-b border-r border-accent/70" />

      {/* PIT STOP header + live stopwatch */}
      <div data-header className="absolute top-[13%] left-1/2 flex -translate-x-1/2 flex-col items-center gap-2" style={{ zIndex: 5 }}>
        <span className="font-mono text-[0.72rem] uppercase tracking-[0.55em] text-accent">Pit Stop</span>
        <span data-timer className="font-mono text-[clamp(1.6rem,4.6vw,2.8rem)] font-semibold tabular-nums leading-none text-ink">
          0.00s
        </span>
        {/* tyre change: worn Softs off, the fresh compound on (shown only when the 3D car is there to do it) */}
        <span
          data-compound
          className="flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-[0.35em] text-silver"
          style={{ opacity: 0, visibility: 'hidden' }}
        >
          <span style={{ color: TYRE_COMPOUND_INFO.soft.css }}>{TYRE_COMPOUND_INFO.soft.label}</span>
          <span aria-hidden>→</span>
          <span data-compound-to style={{ color: TYRE_COMPOUND_INFO.hard.css }}>
            {TYRE_COMPOUND_INFO.hard.label}
          </span>
        </span>
      </div>

      {/* exhaust trail — drifts off the rear (upper-right) while parked */}
      <div aria-hidden className="absolute inset-0">
        {[
          'left-[78%] top-[44%] h-[32vh] w-[32vh]',
          'left-[86%] top-[38%] h-[24vh] w-[24vh]',
        ].map((pos) => (
          <span
            key={pos}
            data-smoke
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full blur-[42px] ${pos}`}
            style={{ background: 'radial-gradient(circle, color-mix(in oklab, var(--color-accent) 16%, transparent), transparent 70%)' }}
          />
        ))}
      </div>

      {/* accent smoke burst — billows off the rear as the car launches out */}
      <div aria-hidden className="absolute inset-0">
        {[
          'left-[72%] top-[48%] h-[42vh] w-[42vh]',
          'left-[82%] top-[42%] h-[30vh] w-[30vh]',
        ].map((pos) => (
          <span
            key={pos}
            data-smoke-exit
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full blur-[46px] ${pos}`}
            style={{ background: 'radial-gradient(circle, color-mix(in oklab, var(--color-accent) 40%, transparent), transparent 72%)' }}
          />
        ))}
      </div>

      {/* pit lane on the ground, under the 28 and the car */}
      <PitLaneMarkingsLayer markings={lane} />

      {/* No.28 — back layer, rises from below, overlapped by the car */}
      <div ref={numberRef} style={{ zIndex: 2 }}>
        <RaceNumber28 variant="sticker" className="h-auto w-[clamp(15rem,50vw,34rem)]" />
      </div>

      {/* tyre smoke — puffs placed by the timeline on the rear contact patches. The layer is above the 28 but below the
          car (z-index 3, painted after the number), so the car body and tyres cut the smoke off where they are in front of it,
          the way smoke from the far tyre is hidden behind the car in the real scene. */}
      <div aria-hidden className="absolute inset-0" style={{ zIndex: 2 }}>
        {Array.from({ length: TYRE_PUFFS }, (_, i) => {
          const size = 13 + ((i * 7) % 5) * 2.5
          return (
            <span
              key={i}
              data-tyre-smoke
              className="absolute left-0 top-0"
              style={{
                width: `${size}vh`,
                height: `${size}vh`,
                opacity: 0,
                visibility: 'hidden',
                backgroundSize: '100% 100%',
              }}
            />
          )
        })}
      </div>

      {/* dot-matrix RB22 — front layer, small enough that the 28 reads behind it.
          The shadow is its own static element so the dots never get filtered. */}
      <div
        ref={carRef}
        className="absolute inset-0 flex items-center justify-center will-change-transform"
        style={{ zIndex: 3 }}
      >
        <div className="relative aspect-[2/1] w-[min(98vw,150vh,1600px)] min-w-[360px]">
          {/* stand-in: roughly the footprint of the 3D car, which has its own ground shadow */}
          <img
            ref={carImgRef}
            src={CAR_SRC}
            width={1714}
            height={918}
            alt=""
            decoding="async"
            className="absolute left-[17%] top-1/2 block h-auto w-[66%] -translate-y-1/2 select-none"
            draggable={false}
          />
          {/* live 3D car; hidden until the scene is ready, then it replaces the image above */}
          <canvas
            ref={carCanvasRef}
            aria-hidden
            className="absolute inset-0 h-full w-full"
            style={{ visibility: 'hidden' }}
          />
        </div>
      </div>

      {/* brand sign-off */}
      <span className="absolute bottom-10 left-1/2 -translate-x-1/2 font-mono text-[0.7rem] uppercase tracking-[0.5em] text-silver" style={{ zIndex: 4 }}>
        {driver.name}
      </span>
    </div>

    {/* Brand-banner reveal layer. A accent panel with the TNP28 logo: the real
        black logo pops in on top for the solid beat, then hides so the mask's
        logo strokes read as transparent windows (page through the mark). A convex
        banner — the logo's hull — then grows from centre to swallow the panel,
        revealing the page cleanly at 100% (the strokes alone can't: their
        negative space + corners stay filled at any scale).

        viewBox = actual viewport px so 1 user-unit = 1 px — no slice distortion.
        Logo box ~60% viewport width (capped 760px), centred, on every breakpoint. */}
    <div
      ref={knockoutRef}
      aria-hidden
      className="pointer-events-none fixed inset-0"
      style={{ zIndex: 'var(--z-transition)', opacity: 0, visibility: 'hidden' }}
    >
      {(() => {
        const { w, h } = vp
        const bw = Math.min(w * 0.6, 760)
        const bh = bw * LOGO_ASPECT
        const x0 = w / 2 - bw / 2
        const y0 = h / 2 - bh / 2
        // Hull points mapped from the normalised logo box into viewport px.
        const poly = LOGO_HULL.map(([nx, ny]) => `${(x0 + nx * bw).toFixed(2)},${(y0 + ny * bh).toFixed(2)}`).join(' ')
        return (
          <svg
            width="100%"
            height="100%"
            viewBox={`0 0 ${w} ${h}`}
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              {/* white = accent panel shows; black = transparent hole (backdrop shows) */}
              <mask id="route-knockout" maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
                <rect x="0" y="0" width={w} height={h} fill="#fff" />
                {/* detailed TNP28 strokes → transparent windows (brand read on the beat) */}
                <image
                  href="/media/tnp28-logo-black.svg"
                  x={x0}
                  y={y0}
                  width={bw}
                  height={bh}
                  preserveAspectRatio="none"
                />
                {/* convex banner hull that grows from centre to swallow the panel */}
                <polygon ref={koGroupRef} points={poly} fill="#000" />
              </mask>
            </defs>
            <rect x="0" y="0" width={w} height={h} fill="var(--color-accent)" mask="url(#route-knockout)" />
            {/* solid black TNP28 on top for the readable beat, then hidden */}
            <image
              ref={solidLogoRef}
              href="/media/tnp28-logo-black.svg"
              x={x0}
              y={y0}
              width={bw}
              height={bh}
              preserveAspectRatio="none"
            />
          </svg>
        )
      })()}
    </div>
    </>
  )
}
