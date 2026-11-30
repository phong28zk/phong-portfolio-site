import { MathUtils, Vector3 } from 'three'

/**
 * The edit for the race-start intro: the end of a lap. Hamilton's W11 and Verstappen's RB16B run side by side at the finish
 * line of the Yas Marina straight, drop into slow motion, and the RB16B blasts past to cross it a tenth ahead. A dip to black, then
 * five seconds on the RB16B as it runs on down the straight: the W11 lifts and drops out of the frame, and once Max is
 * clear the camera cuts round his car, a new angle every 0.6 s for three seconds.
 * Everything here is a pure function of time, so the intro timeline can play, scrub or skip it; nothing keeps state.
 *
 * World: the track runs along +Z, x is across it (+X is to the left of a car facing +Z), y is up, all in metres.
 */

/** Length of the whole shot, in seconds. */
export const BATTLE_SECONDS = 8.0
/** Ground speed of the pair along the straight at full playback rate, m/s (about 345 km/h, top speed at the line). */
export const CAR_SPEED = 96
/** Where the finish line is painted on the track (z, metres). */
export const FINISH_Z = 300
/** Distance from each car's model origin (the centre of its footprint) to its nose, from the models' bounding boxes. */
export const NOSE_OFFSET = { w11: 2.849, rb16b: 2.755 } as const
/** How far the RB16B nose is ahead of the W11 nose as it crosses the line, metres: a tenth of a second at CAR_SPEED. */
export const FINISH_GAP = 0.1 * CAR_SPEED

/** Head-on shot A runs to this time; the high finish shot takes over. */
const CUT = 1.3
/** The RB16B nose reaches the line at this time, inside the slow-motion hold. */
const LINE_TIME = 2.3
/** The slow-motion hold runs at a twentieth of full speed. */
export const SLOW_RATE = 0.05
const RAMP_START = 1.6
const RAMP_END = 2.2
/** The dip to black after the line: it starts here, is black at DIP_BLACK, and opens on the follow shot by DIP_END. */
const FADE_START = 2.72
const DIP_BLACK = 2.95
const DIP_END = 3.3
/** Under the black the slow motion ends, back to full speed for the follow shot, which is cut in here. */
const FOLLOW_START = 2.97
/** The last fade, to the page. */
const END_FADE_START = 7.5
/** The W11 lifts this long into the follow shot (car time, s), then slows at W11_BRAKE (m/s/s) and falls out of the frame. */
const W11_LIFT_DELAY = 0.3
const W11_BRAKE = 14
/** Once the RB16B is clear, three seconds of cuts round it (ANGLES, one after another), up to the end of the shot. */
const ANGLES_START = 4.5
const ANGLES_SECONDS = 3
/** Lane centres, metres either side of the track centre line: the W11 is the one nearer the high camera. */
const LANE = { w11: -1.1, rb16b: 1.1 } as const

const smooth = MathUtils.smoothstep

// --- time: full speed into the last metres, then the ramp down into slow motion ---

const TABLE_STEPS_PER_SECOND = 480
/** Car time passing per second of real time: 1 at full speed, SLOW_RATE in the slow-motion hold. */
export const playbackRate = (t: number) =>
  MathUtils.lerp(MathUtils.lerp(1, SLOW_RATE, smooth(t, RAMP_START, RAMP_END)), 1, smooth(t, DIP_BLACK - 0.05, FOLLOW_START + 0.05))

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
const W11_LIFT_CAR_TIME = carTime(FOLLOW_START) + W11_LIFT_DELAY

// --- the two cars ---

export interface CarPose {
  x: number
  /** Where the car's model origin is; add NOSE_OFFSET for the nose. */
  z: number
  yaw: number
  /** Ground speed at full playback rate, m/s (what the wheels turn with). */
  speed: number
}
export interface CarPoses {
  w11: CarPose
  rb16b: CarPose
}

export const makeCarPoses = (): CarPoses => ({
  w11: { x: 0, z: 0, yaw: 0, speed: CAR_SPEED },
  rb16b: { x: 0, z: 0, yaw: 0, speed: CAR_SPEED },
})

/**
 * Where both cars are at car time ct. The RB16B nose is exactly on the line at LINE_TIME. Lewis starts a car length and
 * more up the road; Max comes out of his tow, blasts past and crosses the line FINISH_GAP (a tenth) ahead. Max
 * runs on flat out; into the follow shot Lewis lifts and brakes, and the gap opens.
 */
export function carPoses(ct: number, out: CarPoses = makeCarPoses()): CarPoses {
  const rbNose = FINISH_Z + CAR_SPEED * (ct - LINE_CAR_TIME)
  const braking = Math.max(0, ct - W11_LIFT_CAR_TIME)
  const lead = MathUtils.lerp(-1.5, FINISH_GAP, smooth(ct, LINE_CAR_TIME - 0.9, LINE_CAR_TIME - 0.1)) + 0.5 * W11_BRAKE * braking * braking
  out.rb16b.x = LANE.rb16b
  out.rb16b.z = rbNose - NOSE_OFFSET.rb16b
  out.rb16b.yaw = 0
  out.rb16b.speed = CAR_SPEED
  out.w11.x = LANE.w11
  out.w11.z = rbNose - lead - NOSE_OFFSET.w11
  out.w11.yaw = 0
  out.w11.speed = CAR_SPEED - W11_BRAKE * braking
  return out
}

// --- camera ---

export interface ShotFrame {
  /** 0 for the head-on shot, 1 for the high finish shot, 2 for the follow shot on the RB16B, 3 for the cuts round it. */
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

/** A slow hand-held drift (periods over a second), never a buzz: a fast shake on a tight frame reads as the car vibrating. */
const shake = (t: number, amount: number, speed: number) =>
  amount * (Math.sin(t * 2.3 * speed) * 0.6 + Math.sin(t * 3.7 * speed + 1.3) * 0.4)

const scratchPoses = makeCarPoses()

/** Below this width / height the screen is a phone held upright, which skips the head-on shot. */
export const PORTRAIT_ASPECT = 0.9
/**
 * The finish camera: high and past the line, looking back down at the pair, off to the screen's left (the W11's side, -X),
 * and low enough that the finish gantry passes behind the cars' rear wings instead of across them.
 */
export const HIGH_CAMERA = { x: -5.5, y: 10, z: FINISH_Z + 17 }
/**
 * High-shot framing, metres either side of the pair at their distance: across an upright frame, top to bottom of a wide
 * one. The lens zooms with their distance, so the pair fill the frame the same way from far up the road to the line.
 */
const HIGH_HALF_WIDTH = 3.2
const HIGH_HALF_HEIGHT = 2.6
/** The follow shot rides with the RB16B, high and a little to its left, ahead of it and looking back down, framed on it alone. */
const FOLLOW_CAMERA = { x: -2.6, y: 7, z: 8.5 }
const FOLLOW_HALF_WIDTH = 2.6
const FOLLOW_HALF_HEIGHT = 3.6

/**
 * The angles cut round the RB16B, each riding with the car. Offsets are from the car's centre in metres (+Z is ahead,
 * -X its left, the side the rim blur discs are on); the camera dollies from `from` to `to` while the angle is up. `half`
 * is the frame's half-size round the car, and `blur` which way the world streaks: 'x' across, 'y' down, 'radial' out.
 */
interface Angle {
  from: [number, number, number]
  to: [number, number, number]
  look: [number, number, number]
  half: number
  blur: 'x' | 'y' | 'radial'
}
const ANGLES: Angle[] = [
  // low beside the left sidepod, wheel height, the road a streak behind it
  { from: [-4.2, 0.5, 1.6], to: [-4.0, 0.45, -0.6], look: [0, 0.4, 0.2], half: 2.3, blur: 'x' },
  // low ahead on the left, the nose coming at the lens
  { from: [-2.4, 0.4, 7.5], to: [-1.8, 0.35, 6.2], look: [0, 0.45, 0.8], half: 1.7, blur: 'radial' },
  // high on the front left, looking down the length of the car at the road streaming under it
  { from: [-4.5, 6.5, 5.5], to: [-3.6, 5.6, 4.2], look: [0, 0.2, -0.2], half: 2.6, blur: 'y' },
  // chasing from behind and above, the straight running away ahead
  { from: [-0.6, 2.4, -8.5], to: [-0.4, 1.9, -7.2], look: [0, 0.7, 1.5], half: 2.2, blur: 'radial' },
  // close on the left front wheel and halo, low
  { from: [-2.6, 0.7, 3.4], to: [-2.9, 0.8, 1.8], look: [0, 0.6, 0.4], half: 1.4, blur: 'x' },
]

/**
 * The camera at time t, written into `out` (pass the same one every frame so the render loop allocates nothing).
 * `aspect` is the frame's width / height.
 *
 * Landscape opens on shot A, a long lens low on the centre line past the finish, the pair running at it. At the cut, and
 * for the whole shot on a phone held upright, the high finish shot: from the upper left looking down, the pair running
 * down the frame into the line and through the slow-motion hold. Under the dip to black, the follow shot: the camera
 * rides with the RB16B, the same high look from the left, and the braking W11 slides back up the frame and out of it.
 */
export function frameAt(t: number, out: ShotFrame = makeShotFrame(), aspect = 16 / 9): ShotFrame {
  const ct = carTime(t)
  const rate = playbackRate(t)
  const poses = carPoses(ct, scratchPoses)
  const pairZ = (poses.w11.z + NOSE_OFFSET.w11 + poses.rb16b.z + NOSE_OFFSET.rb16b) / 2 - 2.6
  // the high frame widens as the RB16B pulls clear, so both cars stay in it
  const spread = 1 + Math.max(0, poses.rb16b.z + NOSE_OFFSET.rb16b - poses.w11.z - NOSE_OFFSET.w11) / 9
  const { position, lookAt, blur } = out

  // the lens zooms with the subject's distance, framed by width on an upright screen and by height on a wide one
  const framedFov = (distance: number, halfWidth: number, halfHeight: number) =>
    MathUtils.radToDeg(2 * Math.atan((aspect < PORTRAIT_ASPECT ? halfWidth / aspect : halfHeight) / distance))

  if (t >= ANGLES_START) {
    out.shot = 3
    const step = ANGLES_SECONDS / ANGLES.length
    const index = Math.min(ANGLES.length - 1, Math.floor((t - ANGLES_START) / step))
    const angle = ANGLES[index]
    const u = MathUtils.clamp((t - ANGLES_START - index * step) / step, 0, 1)
    const car = poses.rb16b
    position.set(
      car.x + MathUtils.lerp(angle.from[0], angle.to[0], u) + shake(t, 0.02, 1.3),
      MathUtils.lerp(angle.from[1], angle.to[1], u) + shake(t + 3, 0.015, 1.3),
      car.z + MathUtils.lerp(angle.from[2], angle.to[2], u),
    )
    lookAt.set(car.x + angle.look[0], angle.look[1], car.z + angle.look[2])
    out.fov = framedFov(position.distanceTo(lookAt), angle.half, angle.half)
    out.roll = 0
    blur.x = angle.blur === 'x' ? 1 : 0
    blur.y = angle.blur === 'y' ? 1 : 0
    blur.amount = angle.blur === 'radial' ? 0 : 50 * rate
    blur.radial = angle.blur === 'radial' ? 0.05 * rate : 0
  } else if (t >= FOLLOW_START) {
    out.shot = 2
    const rbCentre = poses.rb16b.z
    const drift = smooth(t, FOLLOW_START, ANGLES_START)
    position.set(
      poses.rb16b.x + FOLLOW_CAMERA.x + shake(t, 0.03, 1),
      FOLLOW_CAMERA.y + shake(t + 3, 0.03, 1),
      rbCentre + FOLLOW_CAMERA.z - 1.5 * drift,
    )
    lookAt.set(poses.rb16b.x, 0.3, rbCentre + 0.6)
    out.fov = framedFov(position.distanceTo(lookAt), FOLLOW_HALF_WIDTH, FOLLOW_HALF_HEIGHT)
    out.roll = 0
    // the camera rides with the car: the road streams down the frame, the car stays sharp
    blur.x = 0
    blur.y = 1
    blur.amount = 40 * rate
    blur.radial = 0.02 * rate
  } else if (t < CUT && aspect >= PORTRAIT_ASPECT) {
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
    out.shot = 1
    position.set(HIGH_CAMERA.x + shake(t, 0.02, 1), HIGH_CAMERA.y + shake(t + 3, 0.02, 1), HIGH_CAMERA.z)
    lookAt.set(0, 0.3, pairZ)
    out.fov = framedFov(position.distanceTo(lookAt), HIGH_HALF_WIDTH * spread, HIGH_HALF_HEIGHT * spread)
    out.roll = 0
    // the pair run down the frame toward the camera; the blur follows their speed, so the slow motion is crisp
    blur.x = 0
    blur.y = 1
    blur.amount = 40 * rate
    blur.radial = 0.02 * rate
  }
  out.fade = Math.max(smooth(t, FADE_START, DIP_BLACK) * (1 - smooth(t, FOLLOW_START, DIP_END)), smooth(t, END_FADE_START, BATTLE_SECONDS))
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
  } else if (t < FOLLOW_START) {
    // the high camera is past the line on the left: the pair sweep under it as they cross, then the dip takes them down
    level = MathUtils.lerp(0.85, 1, smooth(t, CUT, LINE_TIME)) * (1 - 0.6 * smooth(t, FADE_START - 0.1, DIP_BLACK))
    pan = MathUtils.lerp(0.4, -0.4, smooth(t, LINE_TIME - 0.3, FADE_START))
  } else {
    // riding with the RB16B: one engine flat out, steady and close; the W11's note is gone with it
    level = MathUtils.lerp(0.4, 0.8, smooth(t, FOLLOW_START, DIP_END))
    pan = 0.15
  }
  level *= 1 - smooth(t, END_FADE_START - 0.1, BATTLE_SECONDS)
  return { pitch, level: MathUtils.clamp(level, 0, 1), pan }
}
