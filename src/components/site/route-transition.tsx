import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { useRouter } from '@tanstack/react-router'
import { driver } from '../../content/driver'
import type { CarScene } from './rb22-transition-scene'
import { INTRO_END_EVENT } from './race-start-intro'
import { makeSmokeCloud } from './smoke-cloud-texture'

// Convex hull of the TNP28 logo alpha, normalised to its 1079×238 box (0..1).
// A convex polygon is the one shape that, scaled from an interior point, clears
// the whole viewport — letterforms / the raw logo strokes never can (their
// counters, the open letter bottoms and the screen corners stay filled and only
// magnify with scale). This hull is the logo's "zone": an angular slanted banner
// that reads as the brand silhouette and swallows the screen cleanly.
const LOGO_ASPECT = 238 / 1079
// The car is the live RB22 (src/components/site/rb22-transition-scene.ts). Until it has
// loaded, or when WebGL is unavailable, the LED-grid render baked by
// scripts/build-dot-matrix.mjs (transparent WebP, 1714x918) stands in for it.
const CAR_SRC = '/media/dot-matrix/rb22-dot-matrix-alpha.webp'
const CAR_MODEL = '/models/rb22.glb'
// Launch wheelspin: the driven rear axle is turned at about 11,000 rpm (the engine range of a launch)
// while the fronts are still rolling slowly, which is what pushes the car away and burns the tyres.
const LAUNCH_RPM = 11000
const LAUNCH_WHEELSPIN = (LAUNCH_RPM * 2 * Math.PI) / 60
// The rear axle starts revving at REV_AT, the car sits revving and smoking until LAUNCH_AT, then goes.
const REV_AT = 0.9
const LAUNCH_AT = 1.4
// Where the rear contact patches sit in the canvas (fractions) if the 3D scene is not loaded; "behind" points up-right.
const FALLBACK_SMOKE = { points: [{ x: 0.64, y: 0.5 }, { x: 0.72, y: 0.4 }], behind: { x: 0.7, y: -0.5 } }
// The parked car's centre sits this far below the viewport centre (vh), matching the dive tween.
const CAR_REST_Y_VH = 8
const TYRE_PUFFS = 12

// The rendered pit-stop highlight: a 16:9 clip and a 9:16 one for portrait screens. It is buffered during idle time
// and plays only if it is ready when the user navigates; otherwise the hand-animated timeline below runs instead.
const PITSTOP_VIDEO = { landscape: '/media/pitstop/pitstop-1080p.mp4', portrait: '/media/pitstop/pitstop-portrait.mp4' }
const PITSTOP_POSTER = '/media/pitstop/pitstop-poster.webp'
const pitstopSrc = () => (window.matchMedia('(max-aspect-ratio: 1/1)').matches ? PITSTOP_VIDEO.portrait : PITSTOP_VIDEO.landscape)
const saveDataOn = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true
const loadPitstopVideo = (video: HTMLVideoElement) => {
  if (saveDataOn()) return
  video.poster = PITSTOP_POSTER
  video.src = pitstopSrc()
  video.load()
}

const LOGO_HULL: ReadonlyArray<readonly [number, number]> = [
  [0, 0.2059], [0.0046, 0.1807], [0.0371, 0.0084], [0.0389, 0],
  [0.7071, 0], [0.9805, 0.416], [0.9991, 0.5462], [0.9296, 0.9244],
  [0.9184, 0.9832], [0.9166, 0.9916], [0.9129, 0.9958], [0.0315, 0.9958],
]

/**
 * Pit-stop wipe between routes. On navigation an anthracite curtain sweeps up,
 * then a pit-stop beat plays inside it:
 *   - a `PIT STOP` header + live stopwatch counts up to a 2.0–2.5s stop time,
 *   - the No.28 (gold) rises from below on a back layer,
 *   - the cut-out car dives into the box (top-right) sitting a touch low so
 *     the 28 reads, holds for the stop, then launches out nose-first to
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
  const numberRef = useRef<HTMLSpanElement>(null)
  const carRef = useRef<HTMLDivElement>(null)
  const carCanvasRef = useRef<HTMLCanvasElement>(null)
  const carImgRef = useRef<HTMLImageElement>(null)
  // The live 3D car; null until three.js and the model have loaded (idle time).
  const sceneRef = useRef<CarScene | null>(null)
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
  // The rendered pit-stop clip (public/media/pitstop, made by scripts/pitstop/render-pitstop.mjs).
  const videoRef = useRef<HTMLVideoElement>(null)

  // Actual viewport pixel dimensions drive the SVG viewBox so 1 user-unit = 1 px.
  // This eliminates `preserveAspectRatio="slice"` distortion on narrow portrait
  // phones. Lazy initialiser reads window immediately on the client so the SVG is
  // present in the first render — the GSAP effect (which runs after render) sees
  // attached refs. On SSR `window` is undefined → falls back to 0,0 (nothing).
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

  // Once the page is idle, decode the stand-in image and load the live 3D car
  // (three.js is a separate chunk, fetched only here), so the first navigation
  // finds both ready instead of popping in. Skipped under reduced motion, where
  // the transition never plays. If the 3D car fails to load, the image stays.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let cancelled = false
    const warm = () => {
      const img = new Image()
      img.src = CAR_SRC
      img.decode().catch(() => {})
      if (videoRef.current) loadPitstopVideo(videoRef.current)
      const canvas = carCanvasRef.current
      if (!canvas) return
      import('./rb22-transition-scene')
        .then((m) => m.createCarScene(canvas, CAR_MODEL))
        .then((scene) => {
          if (cancelled) return scene.dispose()
          sceneRef.current = scene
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
    const video = videoRef.current
    if (!panel || !number || !car || !knockout || !koGroup || !solidLogo) return

    const q = gsap.utils.selector(panel)
    const smoke = q('[data-smoke]')
    const smokeExit = q('[data-smoke-exit]')
    const tyreSmoke = q('[data-tyre-smoke]')
    const header = q('[data-header]')[0]
    const timer = q('[data-timer]')[0]
    // Three different clouds, shared out among the puffs.
    const clouds = [makeSmokeCloud(), makeSmokeCloud(), makeSmokeCloud()].map((url) => `url(${url})`)
    tyreSmoke.forEach((puff, i) => {
      puff.style.backgroundImage = clouds[i % clouds.length]
    })

    // Draws the 3D car every GSAP tick while a transition runs (the context is idle otherwise).
    const tick = (_time: number, deltaMs: number) => sceneRef.current?.render(Math.min(deltaMs, 50) / 1000)
    const stopTick = () => gsap.ticker.remove(tick)

    // Banner geometry from real px: a hull box this wide, centred, plus the
    // scale that grows it past the screen corners (+margin) for a 100% clear.
    const bannerGeometry = () => {
      const bannerH = Math.min(window.innerWidth * 0.6, 760) * LOGO_ASPECT
      return {
        cx: window.innerWidth / 2,
        cy: window.innerHeight / 2,
        swallowScale: (Math.hypot(window.innerWidth, window.innerHeight) / bannerH) * 1.6,
      }
    }

    const play = () => {
      // Kill any in-flight timeline + tweens, then hard-reset BOTH the panel
      // and the knockout layer to fully hidden BEFORE building the new run. A
      // rapid re-navigation can interrupt mid-flight, so this is the invariant
      // that prevents either surface from being left stuck over the page.
      tlRef.current?.kill()
      stopTick()
      const scene = sceneRef.current
      if (scene) gsap.killTweensOf(scene.drive)
      gsap.killTweensOf([panel, number, car, header, knockout, koGroup, solidLogo, ...(video ? [video] : []), ...smoke, ...smokeExit, ...tyreSmoke])
      const { cx, cy } = bannerGeometry()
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
        tyreSmoke.forEach((puff, i) => {
          const p = anchors.points[i % anchors.points.length]
          const jitter = () => (Math.random() - 0.5) * window.innerHeight * 0.03
          // start a little way behind the tyre so the smoke leaves it clear: the wheelspin has to stay visible
          const lead = window.innerHeight * 0.07
          const x0 = left + p.x * width + dirX * lead + jitter()
          const y0 = top + p.y * height + dirY * lead + jitter()
          const drift = window.innerHeight * (0.1 + 0.22 * Math.random())
          const start = REV_AT + 0.08 + (i / TYRE_PUFFS) * (LAUNCH_AT - REV_AT + 0.1)
          smokeTl
            .fromTo(puff, { xPercent: -50, yPercent: -50, x: x0, y: y0, scale: 0.3, rotation: Math.random() * 360, autoAlpha: 0 }, { scale: 0.9, autoAlpha: 0.7, duration: 0.2, ease: 'power2.out' }, start)
            .to(puff, { x: x0 + dirX * drift, y: y0 + dirY * drift, scale: 2.4, rotation: `+=${(Math.random() - 0.5) * 80}`, autoAlpha: 0, duration: 0.95, ease: 'power1.out' }, start + 0.2)
        })
        return smokeTl
      }

      // The video runs only when it is already buffered, for the current orientation, and the user has not asked
      // to save data; anything else plays the hand-animated version. Navigation itself never waits for the video.
      let videoRun: HTMLVideoElement | null = null
      if (video) {
        video.pause()
        gsap.set(video, { autoAlpha: 0 })
        // video.src is only set once the idle warm-up has started the download (never during saveData)
        if (video.getAttribute('src')) {
          if (!video.src.endsWith(pitstopSrc())) loadPitstopVideo(video) // orientation changed: ready for next time
          else if (video.readyState >= 3 && Number.isFinite(video.duration)) videoRun = video
        }
      }

      const tl = gsap.timeline({
        // If interrupted, force EVERY full-screen layer hidden so none linger.
        onInterrupt: () => {
          gsap.set([panel, knockout, solidLogo, ...tyreSmoke], { autoAlpha: 0 })
          if (video) { video.pause(); gsap.set(video, { autoAlpha: 0 }) }
          stopTick()
        },
      })
      tlRef.current = tl
      if (videoRun) {
        buildVideoRun(tl, videoRun)
        addSignOff(tl, videoRun.duration - 0.53, videoRun)
        return
      }
      tl
        .add(() => {
          if (scene) gsap.ticker.add(tick)
        })
        .set(panel, { autoAlpha: 1, yPercent: 100 })
        .set(header, { autoAlpha: 0, y: -16 })
        .set(number, { autoAlpha: 0, yPercent: 90, scale: 0.92 })
        .set(car, { autoAlpha: 0, x: '90vw', y: '-35vh', scale: 0.85, rotation: 0 })
        // the car arrives rolling, yawed toward the box
        .add(() => {
          if (scene) Object.assign(scene.drive, { spin: 96, rearSpin: 0, yaw: 0.18 })
        })
        .set([...smoke, ...smokeExit, ...tyreSmoke], { autoAlpha: 0, scale: 0.4 })
        .to(panel, { yPercent: 0, duration: 0.4, ease: 'expo.out' })
        // pit-stop header + stopwatch begins
        .to(header, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power3.out' }, 0.12)
        .to(counter, { v: stop, duration: 1.0, ease: 'none', onUpdate: renderTime }, 0.2)
        // No.28 rises on the back layer
        .to(number, { autoAlpha: 1, yPercent: 0, scale: 1, duration: 0.5, ease: 'power3.out' }, 0.16)
        // car dives into the box (top-right -> centre, pushed a little low)
        .to(car, { autoAlpha: 1, x: '0vw', y: '8vh', scale: 1, duration: 0.6, ease: 'power3.out' }, 0.2)
        // the car drives in along its own axis: down-left at the slope of its wheelbase on screen

        // wheels slow to a stop as the car settles into the box, the body swings square
        .to(scene?.drive ?? {}, { yaw: 0, duration: 0.6, ease: 'power3.out' }, 0.2)
        // the wheels keep turning fast through the dive and only wind down as the car settles
        .to(scene?.drive ?? {}, { spin: 0, duration: 0.95, ease: 'power2.out' }, 0.2)
        // idle exhaust drifts off the rear while parked
        .to(smoke, { autoAlpha: 0.4, scale: 1, duration: 0.5, ease: 'power2.out', stagger: 0.06 }, 0.5)
        // the stop — a small jack settle while the clock runs
        .to(car, { y: '9.4vh', duration: 0.14, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 0.9)
        // the rear axle revs against the brakes: wheelspin builds (hidden behind a blur disc once it is too fast to see)
        // while tyre smoke boils off the rear contact patches and is left hanging there as the car launches away
        .to(scene?.drive ?? {}, { rearSpin: LAUNCH_WHEELSPIN, duration: 0.3, ease: 'power2.in' }, REV_AT)
        .add(buildTyreSmoke(), 0)
        // launch out — explosive F1 launch nose-first along the car's own axis (down-left).
        // expo.in slams acceleration hard and the car grows as the nose comes toward the
        // camera, clearing the screen before it fades. The canvas is never filtered.
        .to(car, { x: '-98vw', y: '58vh', scale: 1.2, autoAlpha: 0, duration: 0.4, ease: 'expo.in' }, LAUNCH_AT)
        // wheels spin up and the body slews as it launches
        .to(scene?.drive ?? {}, { spin: 180, yaw: -0.12, duration: 0.4, ease: 'expo.in' }, LAUNCH_AT)
        .to(number, { autoAlpha: 0, yPercent: -30, duration: 0.4, ease: 'power2.in' }, LAUNCH_AT + 0.07)
        .to(smoke, { autoAlpha: 0.55, scale: 1.7, duration: 0.5, ease: 'power1.out' }, LAUNCH_AT)
        .to(smokeExit, { autoAlpha: 0.75, scale: 1.3, duration: 0.5, ease: 'power2.out', stagger: 0.08 }, LAUNCH_AT + 0.05)
        .to(header, { autoAlpha: 0, y: -10, duration: 0.22, ease: 'power2.in' }, LAUNCH_AT + 0.45)
        .to([...smoke, ...smokeExit], { autoAlpha: 0, scale: 2, duration: 0.5, ease: 'power1.out' }, LAUNCH_AT + 0.55)
      addSignOff(tl, LAUNCH_AT, null)
    }

    // The highlight video: the panel slides in with the clip already rolling and the sign-off lands on the clip's
    // last frame, a hard cut to the TNP28 banner. The DOM layers of the hand-animated version stay hidden.
    const buildVideoRun = (tl: gsap.core.Timeline, video: HTMLVideoElement) => {
      tl.set(panel, { autoAlpha: 1, yPercent: 100 })
        .set([header, number, car, ...smoke, ...smokeExit, ...tyreSmoke], { autoAlpha: 0 })
        .set(video, { autoAlpha: 1 })
        .add(() => {
          video.currentTime = 0
          video.play().catch(() => gsap.set(video, { autoAlpha: 0 }))
        })
        .to(panel, { yPercent: 0, duration: 0.3, ease: 'expo.out' }, 0)
    }

    // The brand sign-off lands at `at` + 0.53s — the accent panel pops in with the real black TNP28 on top (the
    // "solid" beat), the logo then hides so its strokes become transparent windows, and the convex banner swallows the screen.
    const addSignOff = (tl: gsap.core.Timeline, at: number, video: HTMLVideoElement | null) => {
      const { cx, cy, swallowScale } = bannerGeometry()
      tl.fromTo(knockout, { autoAlpha: 0, scale: 0.9 }, { autoAlpha: 1, scale: 1, duration: 0.46, ease: 'expo.out' }, at + 0.53)
        .fromTo(solidLogo, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: 'power2.out' }, at + 0.59)
        // hide the solid logo → the mask's TNP28 strokes become transparent
        // windows (the new page peeks through the mark).
        .to(solidLogo, { autoAlpha: 0, duration: 0.12, ease: 'power1.out' }, at + 1.25)
        .to(panel, { autoAlpha: 0, duration: 0.32, ease: 'power2.inOut' }, at + 1.27)
        // SWALLOW: the convex banner hull grows from the viewport centre. Being
        // convex with the origin inside it, it clears 100% — no gold bays like
        // the letterforms / raw logo strokes leave.
        .to(koGroup, { scale: swallowScale, svgOrigin: `${cx} ${cy}`, duration: 0.72, ease: 'power2.inOut' }, at + 1.47)
        // banner has swallowed the screen — page already fully shown; a short
        // fade clears the now-invisible surface cleanly.
        .to(knockout, { autoAlpha: 0, duration: 0.18, ease: 'power1.out' }, at + 2.17)
        // final guaranteed-hidden state for every full-screen layer + reset the
        // banner to collapsed so the next navigation starts clean.
        .set([panel, knockout, solidLogo], { autoAlpha: 0 })
        .set(knockout, { scale: 1 })
        .set(koGroup, { scale: 0 })
        .add(() => {
          if (video) { video.pause(); gsap.set(video, { autoAlpha: 0 }) }
        })
        .add(stopTick)
    }

    const unsubscribe = router.subscribe('onBeforeNavigate', play)
    return () => {
      unsubscribe()
      stopTick()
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
      <div aria-hidden className="bg-telemetry-grid absolute inset-0 opacity-25" />
      <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-accent" />
      <span aria-hidden className="absolute left-8 top-8 h-12 w-12 border-l border-t border-accent/70" />
      <span aria-hidden className="absolute bottom-8 right-8 h-12 w-12 border-b border-r border-accent/70" />

      {/* PIT STOP header + live stopwatch */}
      <div data-header className="absolute top-[13%] left-1/2 flex -translate-x-1/2 flex-col items-center gap-2" style={{ zIndex: 5 }}>
        <span className="font-mono text-[0.72rem] uppercase tracking-[0.55em] text-accent">Pit Stop</span>
        <span data-timer className="font-mono text-[clamp(1.6rem,4.6vw,2.8rem)] font-semibold tabular-nums leading-none text-ink">
          0.00s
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

      {/* tyre smoke — puffs placed by the timeline on the rear contact patches; the layer sits behind the car so the smoke billows out from behind the tyres */}
      <div aria-hidden className="absolute inset-0" style={{ zIndex: 4 }}>
        {Array.from({ length: TYRE_PUFFS }, (_, i) => {
          const size = 24 + ((i * 7) % 5) * 5
          return (
            <span
              key={i}
              data-tyre-smoke
              className="absolute left-0 top-0 blur-[3px]"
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

      {/* No.28 — back layer, rises from below, overlapped by the car */}
      <span
        ref={numberRef}
        className="font-signature text-[clamp(7rem,24vw,16rem)] leading-none tracking-[0.02em] text-accent drop-shadow-[0_0_44px_rgba(238,179,0,0.45)]"
        style={{ zIndex: 2 }}
      >
        {driver.number}
      </span>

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

      {/* pit-stop highlight clip — fills the panel above every DOM layer; src is set during idle time */}
      <video
        ref={videoRef}
        aria-hidden
        muted
        playsInline
        preload="none"
        disablePictureInPicture
        disableRemotePlayback
        className="absolute inset-0 h-full w-full object-cover"
        style={{ zIndex: 6, opacity: 0, visibility: 'hidden' }}
      />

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
      {vp.w > 0 && (() => {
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
                  href="/media/tnp28-logo-black.png"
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
              href="/media/tnp28-logo-black.png"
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
