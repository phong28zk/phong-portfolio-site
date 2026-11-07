import { MathUtils, Vector3 } from 'three'

/**
 * The edit for the race-start intro: Hamilton's W11 and Verstappen's RB16B side by side on the back straight at Yas Marina,
 * cut like a rivalry highlight on a short-video feed. Everything here is a pure function of time, so the intro timeline can
 * play, scrub or skip it; nothing keeps state.
 *
 * World: the track runs along +Z, x is across it (+X is to the left of a car facing +Z), y is up, all in metres.
 */

/** Length of the whole shot, in seconds. */
export const BATTLE_SECONDS = 3.9
/** Ground speed of the pair along the straight, m/s (about 280 km/h). */
export const CAR_SPEED = 78

/** Start time of each shot; the last one runs to BATTLE_SECONDS. */
const CUTS = [0, 0.95, 1.95, 2.95]
const FADE_OUT = 0.14

const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453
  return s - Math.floor(s)
}
const smooth = MathUtils.smoothstep

// --- time: a speed ramp, so the middle of the edit drops into slow motion and the rest rushes ---

const TABLE_STEPS_PER_SECOND = 480
const rateAt = (t: number) => {
  let rate = 1
  rate = MathUtils.lerp(rate, 0.38, smooth(t, 1.12, 1.26) * (1 - smooth(t, 1.6, 1.78)))
  rate = MathUtils.lerp(rate, 1.45, smooth(t, 1.95, 2.05) * (1 - smooth(t, 2.8, 2.95)))
  return rate
}
// Car time is the integral of the rate, tabulated once.
const carTimeTable = (() => {
  const table = [0]
  const n = Math.ceil(BATTLE_SECONDS * TABLE_STEPS_PER_SECOND)
  for (let i = 1; i <= n; i++) table.push(table[i - 1] + rateAt(i / TABLE_STEPS_PER_SECOND) / TABLE_STEPS_PER_SECOND)
  return table
})()
/** Seconds of car motion that have happened by real time t. */
export function carTime(t: number): number {
  const f = MathUtils.clamp(t, 0, BATTLE_SECONDS) * TABLE_STEPS_PER_SECOND
  const i = Math.min(Math.floor(f), carTimeTable.length - 2)
  return MathUtils.lerp(carTimeTable[i], carTimeTable[i + 1], f - i)
}

// --- the two cars ---

export interface CarPose {
  x: number
  z: number
  yaw: number
}

/** Where both cars are at car time ct. Lewis leads, Max sits in his tow, pulls out beside him, then goes ahead. */
export function carPoses(ct: number): { w11: CarPose; rb16b: CarPose } {
  const base = CAR_SPEED * ct
  const w11x = (c: number) => -1.7 + 0.22 * Math.sin(c * 2.3)
  const rbx = (c: number) => -1.7 + 3.4 * smooth(c, 0.45, 1.25) - 1.9 * smooth(c, 2.5, 3.6) + 0.18 * Math.sin(c * 2.9 + 1)
  const rbz = (c: number) => CAR_SPEED * c - 12 + 18 * smooth(c, 0.5, 1.9) + 5 * smooth(c, 1.9, 3.9)
  const yawOf = (x: (c: number) => number, c: number) => Math.atan2(x(c + 0.02) - x(c - 0.02), CAR_SPEED * 0.04)
  return {
    w11: { x: w11x(ct), z: base + 4, yaw: yawOf(w11x, ct) },
    rb16b: { x: rbx(ct), z: rbz(ct), yaw: yawOf(rbx, ct) },
  }
}

// --- camera ---

export interface ShotFrame {
  shot: number
  position: Vector3
  lookAt: Vector3
  /** Vertical field of view, degrees. */
  fov: number
  /** Roll in radians. */
  roll: number
  /** Motion blur on whatever is not in focus: direction (unit, screen space), length in pixels at 1080p, and radial amount. */
  blur: { x: number; y: number; amount: number; radial: number }
}

const shake = (t: number, amount: number, speed: number) =>
  amount * (Math.sin(t * 17.3 * speed) * 0.55 + Math.sin(t * 41.7 * speed + 1.3) * 0.3 + Math.sin(t * 83.1 * speed + 2.1) * 0.15)

const centreOf = (ct: number, target = new Vector3()) => {
  const { w11, rb16b } = carPoses(ct)
  return target.set((w11.x + rb16b.x) / 2, 0, (w11.z + rb16b.z) / 2)
}

const shotIndex = (t: number) => {
  let shot = 0
  for (let i = 0; i < CUTS.length; i++) if (t >= CUTS[i]) shot = i
  return shot
}

/** The camera at (stuttered) time t. `pose` is the pair's centre, which the shots aim at. */
export function frameAt(t: number): ShotFrame {
  const shot = shotIndex(t)
  const local = t - CUTS[shot]
  const length = (CUTS[shot + 1] ?? BATTLE_SECONDS) - CUTS[shot]
  const u = local / length
  const ct = carTime(t)
  const pair = centreOf(ct)
  const position = new Vector3()
  const lookAt = new Vector3()
  let fov = 30
  let roll = 0
  let blur = { x: 1, y: 0, amount: 0, radial: 0 }

  if (shot === 0) {
    // A long lens low beside the track, head-on: the pair grows out of the distance, the lights behind them squashed together.
    const landing = centreOf(carTime(CUTS[1]))
    position.set(4.2 + shake(t, 0.03, 1), 0.7 + shake(t + 3, 0.025, 1), landing.z + 15)
    lookAt.copy(pair).add(new Vector3(-0.4, 0.55, 0))
    fov = MathUtils.lerp(13, 11, u)
    roll = 0.03 * (1 - u)
    blur = { x: 1, y: 0, amount: 10, radial: 0.04 }
  } else if (shot === 1) {
    // Side-on at wheel height, tracking in slow motion: Max edges alongside, the road smears behind.
    position.set(pair.x + MathUtils.lerp(9.4, 7.2, u) + shake(t, 0.05, 1.4), 0.5 + shake(t + 5, 0.04, 1.4), pair.z - 1.2 + MathUtils.lerp(-1.6, 1.4, u))
    lookAt.copy(pair).add(new Vector3(0, 0.42, 0))
    fov = MathUtils.lerp(24, 19, u)
    roll = -0.025
    blur = { x: 1, y: 0, amount: 78, radial: 0 }
  } else if (shot === 2) {
    // Low behind, close, a wide lens: the Red Bull draws ahead through the Mercedes' tow.
    position.set(pair.x + 0.5 + shake(t, 0.06, 1.8), 0.55 + shake(t + 7, 0.05, 1.8), pair.z - MathUtils.lerp(13.5, 8.5, u))
    lookAt.copy(pair).add(new Vector3(0, 0.62, 3))
    fov = MathUtils.lerp(34, 40, u)
    roll = 0.05 - 0.09 * u
    blur = { x: 0.35, y: 0, amount: 26, radial: 0.2 }
  } else {
    // Trackside, the camera standing still: the pair blasts past it and the lens whips round to follow.
    const pass = centreOf(carTime(CUTS[3] + 0.5 * length))
    position.set(-5.6 + shake(t, 0.03, 1), 0.42 + shake(t + 9, 0.03, 1), pass.z)
    lookAt.copy(pair).add(new Vector3(0, 0.5, 0))
    const closeness = 1 - MathUtils.clamp(Math.abs(pair.z - pass.z) / 40, 0, 1)
    fov = MathUtils.lerp(26, 52, closeness * closeness)
    roll = 0.04 * Math.sin(u * 5)
    blur = { x: 1, y: 0, amount: 30 + 150 * closeness * closeness, radial: 0 }
  }

  // A punch on every cut: the lens starts a touch tight and settles.
  fov *= 1 - 0.1 * Math.exp(-local * 13)
  return { shot, position, lookAt, fov, roll, blur }
}

// --- sound ---

/**
 * What the two engines sound like at (real, not stuttered) time t, following the edit: they climb through the shot, drop
 * to a deep growl in the slow motion, and the last shot is a fly-by with the pitch falling away as they pass the camera.
 * Plain numbers, so the intro's sound can play it without knowing anything about the scene.
 */
export function soundAt(t: number): { pitch: number; level: number; pan: number } {
  const shot = shotIndex(t)
  const local = t - CUTS[shot]
  const length = (CUTS[shot + 1] ?? BATTLE_SECONDS) - CUTS[shot]
  const u = MathUtils.clamp(local / length, 0, 1)
  // The speed ramp is the pitch ramp: slow motion drags the engines down, the rush after it pulls them up.
  const rate = (carTime(t + 0.02) - carTime(t - 0.02)) / 0.04
  let pitch = (300 + 170 * smooth(t, 0, BATTLE_SECONDS)) * (0.55 + 0.45 * rate)
  let level: number
  let pan = 0
  if (shot === 0) {
    // head-on, far off and coming: Doppler raises the pitch, the level swells
    pitch *= 1.15
    level = MathUtils.lerp(0.25, 0.75, u * u)
    pan = 0.2
  } else if (shot === 1) {
    level = 1
  } else if (shot === 2) {
    level = 0.8
  } else {
    // the camera stands still and the pair go past it at the middle of the shot
    const passing = smooth(u, 0.35, 0.65)
    pitch *= MathUtils.lerp(1.18, 0.8, passing)
    level = MathUtils.lerp(0.6, 1, smooth(u, 0, 0.45)) * (1 - 0.75 * smooth(u, 0.5, 1))
    pan = MathUtils.lerp(-0.3, 0.9, passing)
  }
  // a dip right after each cut, so the cuts are heard, and the engines are gone with the picture
  for (const cut of CUTS) if (cut > 0 && t >= cut) level *= 1 - 0.6 * Math.exp(-(t - cut) * 28)
  level *= 1 - smooth(t, BATTLE_SECONDS - 0.3, BATTLE_SECONDS)
  return { pitch, level: MathUtils.clamp(level, 0, 1), pan }
}

// --- the glitch layer ---

export interface GlitchFrame {
  /** 0..1, how hard the picture is tearing. */
  glitch: number
  /** Changes in steps, so the tearing pattern jumps instead of crawling. */
  seed: number
  /** White flash on the cut. */
  flash: number
  /** Fade to black at the very end. */
  fade: number
  /** Letterbox bar height as a share of the frame; it slides in at the start. */
  bars: number
}

export function glitchAt(t: number): GlitchFrame {
  let glitch = 0
  let flash = 0
  for (const cut of CUTS) {
    const d = t - cut
    if (cut > 0 && d >= 0 && d < 0.1) glitch = Math.max(glitch, 0.22 * Math.exp(-d * 20))
    if (d >= 0 && cut > 0) flash = Math.max(flash, 0.5 * Math.exp(-d * 22))
  }
  // small tears now and then, and a heavy one as the pair clears the camera
  const step = Math.floor(t * 17)
  if (hash(step) > 0.99) glitch = Math.max(glitch, 0.1)
  const tail = (t - (BATTLE_SECONDS - 0.4)) / 0.4
  if (tail > 0) glitch = Math.max(glitch, 0.15 * tail)
  return {
    glitch: Math.min(glitch, 1),
    seed: Math.floor(t * 12) + 1,
    flash,
    fade: smooth(t, BATTLE_SECONDS - FADE_OUT, BATTLE_SECONDS),
    bars: smooth(t, 0.05, 0.5) * 0.12,
  }
}

/**
 * The time the picture shows. After each cut the frame rate drops for a moment and now and then a frame is held, so the
 * edit judders the way a short-video effect does; the glitch layer itself keeps running on real time.
 */
export function stutterTime(t: number): number {
  let shown = t
  let lastCut = 0
  for (const cut of CUTS) {
    const d = t - cut
    if (d >= 0) lastCut = cut
    if (d > 0.02 && d < 0.2) shown = cut + Math.floor(d / 0.055) * 0.055
  }
  const hold = Math.floor(t * 9)
  // a held frame never reaches back across a cut into the previous shot
  if (hash(hold * 3.7) > 0.97) shown = Math.max(Math.min(shown, hold / 9), lastCut)
  return shown
}
