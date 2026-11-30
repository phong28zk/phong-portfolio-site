import {
  BackSide,
  Box3,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three'
import type { Material, MeshStandardMaterial, Object3D, Texture } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { BATTLE_SECONDS, HIGH_CAMERA, carPoses, carTime, frameAt, makeCarPoses, makeShotFrame, playbackRate, soundAt } from './battle-shot-director'
import { createBattlePost } from './battle-post-processing'
import { buildTrackWorld } from './battle-track-world'
import { addWheelBlurDisc, createWheelBlurTexture, SILVER_RIM } from './wheel-motion-blur'
import { mountWheelOnTrueAxle } from './wheel-true-axle'

export { BATTLE_SECONDS }

/**
 * Two cars finishing a lap at Yas Marina (battle-shot-director.ts): Hamilton's W11 and Verstappen's RB16B, a head-on shot,
 * a high one at the line in slow motion, then the RB16B alone running on, drawn live for the race-start intro.
 *
 * The picture is a function of `drive.progress` (0..1), so the intro timeline can run, scrub or skip it. Only the wheels
 * keep a little state: they spin with the time passed to `render`.
 */

const yieldToPage = () => new Promise<void>((resolve) => globalThis.setTimeout(resolve, 0))
const MAX_RENDER_WIDTH = 2000
const MAX_PIXEL_RATIO = 1.5
/**
 * The wheels turn at the cars' real speed (scaled by the slow motion), but no more than this per frame: past it the spokes
 * strobe or seem to run backwards. The rest of the speed shows as the rim blur disc.
 */
const MAX_WHEEL_STEP = 0.3
const WHEEL_RADIUS = 0.33
/** Wheel speed (rad/s) at which the rim blur disc starts to show, and at which it is at its strongest. */
const BLUR_FROM_SPIN = 14
const FULL_BLUR_SPIN = 90
const MAX_BLUR_OPACITY = 0.85
/** The W11's dark rims, as their blur disc's colour. */
const W11_RIM = 0x2c3038
/**
 * The RB16B's GLB leaves every material at the glTF default metalness of 1, paint and carbon included. In a bright
 * viewer that passes, but under the night lights the whole car turns into a mirror: black, with the orange kicker
 * smeared over the engine cover. Only these stay metal; the rest become the painted, carbon and rubber surfaces they are.
 */
const RB16B_METALS = /chrome|wheel_hub|disc|mirror/i
/** The light the cars sit in: dark, with long bright strips above and coloured panels at the sides, so paint and carbon pick up streaky reflections. */
function createNightEnvironment(): Scene {
  const room = new Scene()
  room.add(new Mesh(new BoxGeometry(60, 30, 80), new MeshBasicMaterial({ color: 0x03050b, side: BackSide })))
  const panel = (w: number, h: number, d: number, x: number, y: number, z: number, color: Color) => {
    const light = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color }))
    light.position.set(x, y, z)
    room.add(light)
  }
  for (const z of [-24, -8, 8, 24]) panel(26, 0.3, 1.6, 0, 14, z, new Color(1, 0.96, 0.9).multiplyScalar(6))
  panel(0.4, 7, 50, -26, 5, 0, new Color(0.25, 0.85, 1).multiplyScalar(2.5))
  panel(0.4, 7, 36, 26, 5, 4, new Color(1, 0.5, 0.18).multiplyScalar(7))
  panel(16, 5, 0.4, 0, 4, 38, new Color(1, 0.62, 0.3).multiplyScalar(5))
  return room
}

export interface BattleScene {
  /** The shot: `progress` runs 0..1 across BATTLE_SECONDS. */
  drive: { progress: number }
  /** Draws the frame for the current progress; `dt` (seconds) spins the wheels. */
  render(dt: number): void
  resize(): void
  /** What the engines do at time t (seconds) of the shot; see soundAt in the director. */
  soundAt: typeof soundAt
  dispose(): void
}

interface RaceCar {
  group: Group
  /** Each wheel's spinner, on the tyre's real axle (wheel-true-axle.ts). */
  wheels: Object3D[]
  /** One rim blur disc per wheel, on the face the camera sees. */
  discs: Mesh[]
  which: 'w11' | 'rb16b'
}

export async function createBattleScene(canvas: HTMLCanvasElement, urls: { rb16b: string; w11: string }): Promise<BattleScene> {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFSoftShadowMap
  renderer.setClearColor(0x02040a, 1)

  const scene = new Scene()
  const pmrem = new PMREMGenerator(renderer)
  const environmentScene = createNightEnvironment()
  scene.environment = pmrem.fromScene(environmentScene, 0.02).texture
  scene.environmentIntensity = 0.9
  environmentScene.traverse((o) => {
    const mesh = o as Mesh
    if (!mesh.isMesh) return
    mesh.geometry.dispose()
    ;(mesh.material as Material).dispose()
  })
  const post = createBattlePost(renderer)
  await yieldToPage()

  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  const [redBull, mercedes] = await Promise.all([loader.loadAsync(urls.rb16b), loader.loadAsync(urls.w11)])
  await yieldToPage()

  const anisotropy = renderer.capabilities.getMaxAnisotropy()
  const world = buildTrackWorld(scene, anisotropy)
  await yieldToPage()

  const cars: RaceCar[] = []
  const blurTexture = createWheelBlurTexture()
  const textures = new Set<Texture>()
  for (const [gltf, which] of [
    [redBull, 'rb16b'],
    [mercedes, 'w11'],
  ] as const) {
    const model = gltf.scene
    const wheels: Object3D[] = []
    model.traverse((o) => {
      // Only the wheel node itself (wheel-f-xp, ...), not the per-material meshes inside it, which would spin twice over.
      if (/^wheel-[fr]-x[pn]$/.test(o.name)) wheels.push(o)
      const mesh = o as Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        const standard = material as MeshStandardMaterial
        if (which === 'rb16b' && standard.isMeshStandardMaterial && !RB16B_METALS.test(standard.name)) standard.metalness = 0
        for (const value of Object.values(material)) {
          const texture = value as Texture | null
          if (!texture?.isTexture) continue
          texture.anisotropy = anisotropy
          textures.add(texture)
        }
      }
    })
    // Stand the car on the ground and centre it on its own footprint.
    const box = new Box3().setFromObject(model)
    model.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2)
    const group = new Group()
    group.add(model)
    scene.add(group)
    // on the face the high finish shot sees, from -X; the head-on shot sees the wheels edge-on
    const viewer = new Vector3(Math.sign(HIGH_CAMERA.x) * 50, 0.4, 0)
    const axles = wheels.map(mountWheelOnTrueAxle)
    // the RB16B's rims are silver, the W11's dark
    const rim = which === 'rb16b' ? SILVER_RIM : W11_RIM
    const discs = axles.map((axle) => addWheelBlurDisc(axle, viewer, blurTexture, rim))
    cars.push({ group, wheels: axles, discs, which })
    await yieldToPage()
  }

  // Cool key from above and behind and a low orange kicker from the front. (A cyan rim light was dropped: on the tarmac it left a blown glint.)
  const hemisphere = new HemisphereLight(0x5a7fc0, 0x04060b, 0.45)
  const key = new DirectionalLight(0xdce8ff, 1.9)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.bias = -0.0004
  key.shadow.radius = 4
  Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 70 })
  const kicker = new DirectionalLight(0xff8a3a, 1.3)
  scene.add(hemisphere, key, key.target, kicker, kicker.target)

  const camera = new PerspectiveCamera(30, 16 / 9, 0.2, 2400)
  const drive = { progress: 0 }

  // Initial upload of every texture, so the first frame of the shot is not the expensive one.
  for (const texture of textures) {
    renderer.initTexture(texture)
    await yieldToPage()
  }

  // Reused every frame: the render loop allocates nothing.
  const poses = makeCarPoses()
  const shot = makeShotFrame()
  let rate = 1

  const frame = () => {
    const t = MathUtils.clamp(drive.progress, 0, 1) * BATTLE_SECONDS
    rate = playbackRate(t)
    carPoses(carTime(t), poses)
    for (const car of cars) {
      const pose = poses[car.which]
      // planted: no chassis hum (at 60 fps a fast one aliases into a visible shake)
      car.group.position.set(pose.x, 0, pose.z)
      car.group.rotation.set(0, pose.yaw, 0, 'YXZ')
    }

    frameAt(t, shot, camera.aspect)
    camera.position.copy(shot.position)
    camera.up.set(0, 1, 0)
    camera.lookAt(shot.lookAt)
    camera.rotateZ(shot.roll)
    camera.fov = shot.fov
    camera.updateProjectionMatrix()
    world.follow(camera.position.x, camera.position.y, camera.position.z)

    // the lights ride along with whatever the camera is on: the pair, then the RB16B alone
    const subject = shot.lookAt
    key.position.set(subject.x - 9, 20, subject.z - 8)
    key.target.position.copy(subject)
    kicker.position.set(subject.x - 12, 2.5, subject.z + 26)
    kicker.target.position.copy(subject)
    return t
  }

  const resize = () => {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) return
    renderer.setPixelRatio(Math.max(1, Math.min(MAX_PIXEL_RATIO, MAX_RENDER_WIDTH / width)))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    post.resize(renderer.domElement.width, renderer.domElement.height)
  }
  const draw = () => {
    const t = frame()
    const focus = camera.position.distanceTo(shot.lookAt)
    post.render(scene, camera, { time: t, focus, blur: shot.blur, fade: shot.fade, bars: shot.bars })
  }
  resize()
  // the rim discs are hidden until the wheels are fast, so show them for this pass: their shader compiles now, not mid-shot
  for (const car of cars) for (const disc of car.discs) disc.visible = true
  draw()
  await renderer.compileAsync(scene, camera)
  for (const car of cars) for (const disc of car.discs) disc.visible = false
  draw()

  return {
    drive,
    resize,
    soundAt,
    render(dt) {
      // Forward rolling: the top of the wheel moves toward +Z, the way the car faces. The real speed (slowed with the
      // picture in slow motion) drives the blur disc; the wheel itself turns no more than MAX_WHEEL_STEP a frame.
      for (const car of cars) {
        // each car's own speed: the W11 slows once it lifts after the line
        const spin = (poses[car.which].speed / WHEEL_RADIUS) * rate
        const step = Math.min(spin * dt, MAX_WHEEL_STEP)
        const blur = MathUtils.smoothstep(spin, BLUR_FROM_SPIN, FULL_BLUR_SPIN) * MAX_BLUR_OPACITY
        for (const wheel of car.wheels) wheel.rotation.x += step
        for (const disc of car.discs) {
          disc.visible = blur > 0.01
          ;(disc.material as MeshBasicMaterial).opacity = blur
        }
      }
      draw()
    },
    dispose() {
      world.dispose()
      blurTexture.dispose()
      for (const car of cars) {
        car.group.traverse((o) => {
          const mesh = o as Mesh
          if (!mesh.isMesh) return
          mesh.geometry.dispose()
          for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) material.dispose()
        })
      }
      for (const texture of textures) texture.dispose()
      key.shadow.map?.dispose()
      post.dispose()
      pmrem.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
