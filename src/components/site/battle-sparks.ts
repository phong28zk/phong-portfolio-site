import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three'

/**
 * The plank grinding on the tarmac. The car does not scrape all the time: now and then it bottoms out for a tenth of a
 * second or so (`bottomingAt`), and for exactly that long a fan of sparks is thrown out behind the floor, with a hot
 * flash where the metal meets the road. Every spark is a pure function of time: it leaves the contact point carrying the
 * car's speed, drag pulls it back relative to the car, it skips along the road with a couple of dying bounces, and it
 * cools from white-yellow through orange to dull red as it goes.
 */

const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453
  return s - Math.floor(s)
}

const GRAVITY = 9.8
const BOUNCE_KEEP = 0.45
const DRAG = 2.2
/** How long a streak is, in seconds of the spark's own flight. */
const STREAK_SECONDS = 0.014
const EVENT_SPACING = 0.34

/** 0..1: how hard car 0 or 1 is grinding the plank at time t. The scene also uses it to hop the chassis. */
export function bottomingAt(car: number, t: number): number {
  let strength = 0
  const first = Math.floor(t / EVENT_SPACING)
  for (let k = first - 1; k <= first; k++) {
    if (hash(k * 1.9 + car * 5.3) < 0.25) continue
    const start = k * EVENT_SPACING + 0.18 * hash(k * 3.1 + car * 17)
    const length = 0.16 + 0.22 * hash(k * 7.7 + car)
    const u = (t - start) / length
    if (u < 0 || u > 1) continue
    // a hard first touch that eases off, with a little chatter on top
    const envelope = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.6)), 0.8)
    strength = Math.max(strength, envelope * (0.65 + 0.35 * hash(k * 11.3 + car)) * (0.8 + 0.2 * Math.sin(t * 140 + k)))
  }
  return strength
}

/** Height of a spark that left the road with vertical speed `vy`, `age` seconds ago, skipping a few times. */
function heightAt(vy: number, age: number): number {
  let v = vy
  let remaining = age
  for (let bounce = 0; bounce < 4; bounce++) {
    const flight = (2 * v) / GRAVITY
    if (remaining < flight) return v * remaining - 0.5 * GRAVITY * remaining * remaining
    remaining -= flight
    v *= BOUNCE_KEEP
  }
  return 0
}

function makeGlowTexture(): CanvasTexture {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  return new CanvasTexture(canvas)
}

export interface Sparks {
  /** Add this to the scene: the sparks and the two contact flashes. */
  group: Group
  /** Positions every spark for time `t`. `origin(car, time, out)` gives where car 0 or 1 touches the road at that time. */
  update(t: number, origin: (car: number, time: number, out: Vector3) => Vector3): void
  dispose(): void
}

const WHITE_HOT = new Color(7, 5.2, 2.4)
const ORANGE = new Color(3.6, 1.15, 0.18)
const DULL_RED = new Color(0.7, 0.08, 0.01)
const mixed = new Color()

export function createSparks(perCar: number, carSpeed: number): Sparks {
  const count = perCar * 2
  const positionAttribute = new Float32BufferAttribute(new Float32Array(count * 6), 3)
  const colorAttribute = new Float32BufferAttribute(new Float32Array(count * 6), 3)
  const positions = positionAttribute.array as Float32Array
  const colors = colorAttribute.array as Float32Array
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', positionAttribute)
  geometry.setAttribute('color', colorAttribute)
  const material = new LineBasicMaterial({ vertexColors: true, blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false })
  const lines = new LineSegments(geometry, material)
  lines.frustumCulled = false

  const glowTexture = makeGlowTexture()
  const glowMaterials = [0, 1].map(() => new SpriteMaterial({ map: glowTexture, color: new Color(5, 2.2, 0.6), blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false }))
  const glows = glowMaterials.map((m) => new Sprite(m))
  const group = new Group()
  group.add(lines, ...glows)
  const scratch = new Vector3()

  return {
    group,
    update(t, origin) {
      for (let i = 0; i < count; i++) {
        const car = i % 2
        const life = 0.3 + 0.5 * hash(i * 1.7)
        const period = life + 0.02 + 0.1 * hash(i * 3.3)
        const shifted = t + period * hash(i * 5.9)
        const cycle = Math.floor(shifted / period)
        const age = shifted - cycle * period
        const born = t - age
        const seed = i * 13.1 + cycle * 7.7
        const o = i * 6
        // a spark is only thrown while the plank is on the road, and thicker the harder it grinds
        if (age > life || hash(seed + 4) > bottomingAt(car, born) * 1.15) {
          positions.fill(0, o, o + 6)
          colors.fill(0, o, o + 6)
          continue
        }
        const vz = carSpeed * (0.82 + 0.16 * hash(seed + 2))
        const vx = (hash(seed) - 0.5) * 2.4
        const vy = 0.25 + 1.7 * hash(seed + 1) * hash(seed + 5)
        origin(car, born, scratch)
        const x0 = scratch.x + (hash(seed + 3) - 0.5) * 0.16
        const z0 = scratch.z
        const place = (a: number, k: number) => {
          const slide = (1 - Math.exp(-DRAG * a)) / DRAG
          positions[o + k * 3] = x0 + vx * slide
          positions[o + k * 3 + 1] = 0.015 + Math.max(0, heightAt(vy, a))
          positions[o + k * 3 + 2] = z0 + vz * slide
        }
        place(age, 0)
        place(Math.max(0, age - STREAK_SECONDS), 1)
        // white-hot at birth, orange for most of its life, then dull red and gone
        const heat = age / life
        mixed.copy(WHITE_HOT).lerp(ORANGE, Math.min(1, heat * 3))
        mixed.lerp(DULL_RED, Math.max(0, heat - 0.4) / 0.6)
        const fade = 1 - heat * heat
        colors[o] = mixed.r * fade
        colors[o + 1] = mixed.g * fade
        colors[o + 2] = mixed.b * fade
        colors[o + 3] = mixed.r * fade * 0.15
        colors[o + 4] = mixed.g * fade * 0.15
        colors[o + 5] = mixed.b * fade * 0.15
      }
      positionAttribute.needsUpdate = true
      colorAttribute.needsUpdate = true

      for (let car = 0; car < 2; car++) {
        const strength = bottomingAt(car, t)
        const glow = glows[car]
        glow.visible = strength > 0.02
        if (!glow.visible) continue
        origin(car, t, scratch)
        glow.position.set(scratch.x, 0.06, scratch.z)
        const size = 0.35 + 0.9 * strength
        glow.scale.set(size, size, 1)
        glowMaterials[car].opacity = Math.min(1, strength * 1.3)
      }
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      for (const m of glowMaterials) m.dispose()
      glowTexture.dispose()
    },
  }
}
