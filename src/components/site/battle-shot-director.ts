import { MathUtils, Vector3 } from 'three'

/**
 * The edit for the race-start intro: the last three seconds of a lap. Hamilton's W11 and Verstappen's RB16B run side by side
 * at the finish line of the Yas Marina straight, drop into slow motion and cross it a nose apart, the RB16B first.
 * Everything here is a pure function of time, so the intro timeline can play, scrub or skip it; nothing keeps state.
 *
 * World: the track runs along +Z, x is across it (+X is to the left of a car facing +Z), y is up, all in metres.
 */

/** Length of the whole shot, in seconds. */
export const BATTLE_SECONDS = 3.0
/** Ground speed of the pair along the straight at full playback rate, m/s (about 345 km/h, top speed at the line). */
export const CAR_SPEED = 96
/** Where the finish line is painted on the track (z, metres). */
export const FINISH_Z = 300
/** Distance from each car's model origin (the centre of its footprint) to its nose, from the models' bounding boxes. */
export const NOSE_OFFSET = { w11: 2.849, rb16b: 2.755 } as const
/** How far the RB16B nose is ahead of the W11 nose as it crosses the line, metres. */
export const FINISH_GAP = 0.12
/** The photo-finish margin as the timing overlay shows it. */
export const FINISH_DELTA_LABEL = `Δ ${(FINISH_GAP / CAR_SPEED).toFixed(3)} s · RB16B`

/** Head-on shot A runs to this time; side-on shot B takes over and runs to BATTLE_SECONDS. */
const CUT = 1.3
/** The RB16B nose reaches the line at this time, inside the slow-motion hold. */
const LINE_TIME = 2.3
const SLOW_RATE = 0.18
const RAMP_START = 1.6
const RAMP_END = 2.2
const FADE_START = 2.72
/** Lane centres, metres either side of the track centre line: the RB16B is the one nearer shot B's camera. */
const LANE = { w11: -1.1, rb16b: 1.1 } as const

const smooth = MathUtils.smoothstep

// --- time: full speed into the last metres, then the ramp down into slow motion ---

const TABLE_STEPS_PER_SECOND = 480
/** Car time passing per second of real time: 1 at full speed, SLOW_RATE in the slow-motion hold. */
export const playbackRate = (t: number) => MathUtils.lerp(1, SLOW_RATE, smooth(t, RAMP_START, RAMP_END))

// Car time is the integral of the rate, tabulated once.
const carTimeTable = (() => {
  const table = [0]
  const n = Math.ceil(BATTLE_SECONDS * TABLE_STEPS_PER_SECOND)
  for (let i = 1; i <= n; i++) table.push(table[i - 1] + playbackRate(i / TABLE_STEPS_PER_SECOND) / TABLE_STEPS_PER_SECOND)
  return table
})()
/** Seconds of car motion that have happened by real time t. */
export function carTime(t: number): number {
  const f = MathUtils.clamp(t, 0, BATTLE_SECONDS) * TABLE_STEPS_PER_SECOND
  const i = Math.min(Math.floor(f), carTimeTable.length - 2)
  return MathUtils.lerp(carTimeTable[i], carTimeTable[i + 1], f - i)
}
const LINE_CAR_TIME = carTime(LINE_TIME)

// --- the two cars ---

export interface CarPose {
  x: number
  /** Where the car's model origin is; add NOSE_OFFSET for the nose. */
  z: number
  yaw: number
}
export interface CarPoses {
  w11: CarPose
  rb16b: CarPose
}

export const makeCarPoses = (): CarPoses => ({ w11: { x: 0, z: 0, yaw: 0 }, rb16b: { x: 0, z: 0, yaw: 0 } })

/**
 * Where both cars are at car time ct. The RB16B nose is exactly on the line at LINE_TIME. Lewis starts a car length and
 * more up the road; Max closes through his tow and draws level a hair before the line, finishing FINISH_GAP ahead.
 */
export function carPoses(ct: number, out: CarPoses = makeCarPoses()): CarPoses {
  const rbNose = FINISH_Z + CAR_SPEED * (ct - LINE_CAR_TIME)
  const lead = MathUtils.lerp(-1.5, FINISH_GAP, smooth(ct, LINE_CAR_TIME - 0.9, LINE_CAR_TIME - 0.1))
  out.rb16b.x = LANE.rb16b
  out.rb16b.z = rbNose - NOSE_OFFSET.rb16b
  out.rb16b.yaw = 0
  out.w11.x = LANE.w11
  out.w11.z = rbNose - lead - NOSE_OFFSET.w11
  out.w11.yaw = 0
  return out
}

// --- camera ---

export interface ShotFrame {
  /** 0 for the head-on shot, 1 for the side-on one. */
  shot: number
  position: Vector3
  lookAt: Vector3
  /** Vertical field of view, degrees. */
  fov: number
  /** Roll in radians. */
  roll: number
  /** Motion blur on whatever is not in focus: direction (unit, screen space), length in pixels at 1080p, and radial amount. */
  blur: { x: number; y: number; amount: number; radial: number }
  /** Fade to black at the end, 0..1. */
  fade: number
  /** Letterbox bar height as a share of the frame; it slides in at the start. */
  bars: number
}

export const makeShotFrame = (): ShotFrame => ({
  shot: 0,
  position: new Vector3(),
  lookAt: new Vector3(),
  fov: 30,
  roll: 0,
  blur: { x: 1, y: 0, amount: 0, radial: 0 },
  fade: 0,
  bars: 0,
})

const shake = (t: number, amount: number, speed: number) =>
  amount * (Math.sin(t * 17.3 * speed) * 0.55 + Math.sin(t * 41.7 * speed + 1.3) * 0.3 + Math.sin(t * 83.1 * speed + 2.1) * 0.15)

const scratchPoses = makeCarPoses()

/**
 * The camera at time t, written into `out` (pass the same one every frame so the render loop allocates nothing).
 * Shot A: a long lens low on the centre line past the finish, the pair running at it. Shot B: on the finish line, side-on
 * at wheel height, the camera standing still while the noses arrive, then easing along with the pair as they pass.
 */
export function frameAt(t: number, out: ShotFrame = makeShotFrame()): ShotFrame {
  const ct = carTime(t)
  const rate = playbackRate(t)
  const poses = carPoses(ct, scratchPoses)
  const pairZ = (poses.w11.z + NOSE_OFFSET.w11 + poses.rb16b.z + NOSE_OFFSET.rb16b) / 2 - 2.6
  const { position, lookAt, blur } = out

  if (t < CUT) {
    const u = t / CUT
    out.shot = 0
    position.set(0.8 + shake(t, 0.02, 1), 1.1 + shake(t + 3, 0.02, 1), FINISH_Z + 24)
    lookAt.set(0, 0.6, pairZ)
    out.fov = MathUtils.lerp(19, 15, u)
    out.roll = 0.02 * (1 - u)
    blur.x = 1
    blur.y = 0
    blur.amount = 8
    blur.radial = 0.03
  } else {
    // The camera is a little past the line, so the far car's nose is not hidden behind the near car's.
    out.shot = 1
    const follow = smooth(t, LINE_TIME - 0.1, FADE_START)
    position.set(9 + shake(t, 0.015, 1), 0.55 + shake(t + 5, 0.012, 1), FINISH_Z + 5)
    lookAt.set(0, 0.5, MathUtils.lerp(FINISH_Z, pairZ, follow))
    out.fov = MathUtils.lerp(26, 22, smooth(t, CUT, RAMP_END))
    out.roll = 0
    blur.x = 1
    blur.y = 0
    // the blur follows the cars' speed, so the slow motion is crisp
    blur.amount = 60 * rate
    blur.radial = 0
  }
  out.fade = smooth(t, FADE_START, BATTLE_SECONDS)
  out.bars = smooth(t, 0.05, 0.5) * 0.12
  return out
}

// --- sound ---

/**
 * What the two engines sound like at time t: flat out and swelling as they run at the camera, then pitch and level glide
 * down with the speed ramp into a deep growl, and gone with the picture. Plain numbers, so the intro's sound can play it
 * without knowing anything about the scene.
 */
export function soundAt(t: number): { pitch: number; level: number; pan: number } {
  const rate = playbackRate(t)
  // the speed ramp is the pitch ramp
  let pitch = (330 + 110 * smooth(t, 0, RAMP_START)) * (0.5 + 0.5 * rate)
  let level: number
  let pan: number
  if (t < CUT) {
    // head-on and coming: Doppler lifts the pitch, the level swells
    const u = t / CUT
    pitch *= 1.1
    level = MathUtils.lerp(0.3, 0.85, u * u)
    pan = 0.1
  } else {
    // beside the camera, which stands on the line: the pair sweep from one side to the other as they cross it
    level = MathUtils.lerp(0.85, 1, smooth(t, CUT, LINE_TIME))
    pan = MathUtils.lerp(0.4, -0.4, smooth(t, LINE_TIME - 0.3, FADE_START))
  }
  level *= 1 - smooth(t, FADE_START - 0.1, BATTLE_SECONDS)
  return { pitch, level: MathUtils.clamp(level, 0, 1), pan }
}
