import {
  NeutralToneMapping,
  BackSide,
  Box3,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShadowMaterial,
  DataTexture,
  RepeatWrapping,
  RedFormat,
  CircleGeometry,
  DoubleSide,
  SRGBColorSpace,
  Texture,
  Vector3,
  WebGLRenderer,
} from 'three'
import type { Material, MeshPhysicalMaterial, Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

/**
 * Front-right three-quarter, nose to the lower-left: the showroom angle of the final
 * reference render (about 62 degrees round from the nose, 27 degrees above the track).
 */
const VIEW_DIRECTION = new Vector3(0.787, 0.454, 0.418).normalize()
/** Share of the half-frame the car may fill; the rest leaves room for the yaw swing and the wheels. */
const FIT_MARGIN = 0.78
/** The canvas never renders wider than this many device pixels. */
const MAX_RENDER_WIDTH = 2400
/** Multiplier on the carbon-fibre albedo (floor, wings, bargeboards). */
const CARBON_LIFT = 1.7
/** Multiplier on the tyre albedo. */
const RUBBER_LIFT = 2.6

/** Lets the browser paint and take input between the heavy set-up steps, so they never stack into one long frame. */
const yieldToPage = () => new Promise<void>((resolve) => setTimeout(resolve, 16))

/** Handle returned by `createCarScene`; the transition drives `drive` and calls `render` each tick. */
export interface CarScene {
  /**
   * Animated by the timeline: wheel spin in rad/s (all four wheels, the rolling speed), extra wheelspin on the
   * two rear wheels in rad/s (the driven axle breaking traction) and body yaw in rad.
   */
  drive: { spin: number; rearSpin: number; yaw: number }
  /**
   * Where the rear tyres touch the ground and which way "behind the car" points, as fractions of the canvas
   * (0..1, y down), for the car square-on (yaw 0). Lets the page place tyre smoke on the real contact patches.
   */
  rearSmokeAnchors(): { points: { x: number; y: number }[]; behind: { x: number; y: number } }
  /** Draws one frame. `dt` is the elapsed time in seconds. */
  render(dt: number): void
  /** Re-reads the canvas CSS size (call on window resize). */
  resize(): void
  dispose(): void
}

/**
 * A wheel spinning at 11,000 rpm turns about three times per frame, which strobes into a slow or reversed spin, and
 * even a third of a turn per frame makes the sidewall lettering and the hub jump around so the tyre looks loose on its
 * axle. Each frame the wheels turn at most this far (about 40 degrees, always forward, so the tyre keeps reading as a
 * steadily turning round wheel), and a motion-blur disc over every wheel sells the speed that the rotation can no
 * longer show.
 */
const MAX_WHEEL_STEP = 0.7
/** How fast a wheel's speed eases toward the commanded one, per second (time constant about 70 ms). */
const WHEEL_RESPONSE = 14
/** Wheel speed (rad/s) at which the smear disc starts to show, and at which it is fully opaque. */
const BLUR_FROM_SPIN = 30
const FULL_BLUR_SPIN = 220
const MAX_BLUR_OPACITY = 0.88

/** Radial smear that stands in for a wheel too fast to see: dark tyre ring, lighter rim ring, dark hub. */
function createWheelBlurTexture(): Texture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  gradient.addColorStop(0, 'rgba(26,28,34,0.85)')
  gradient.addColorStop(0.2, 'rgba(34,36,44,0.8)')
  gradient.addColorStop(0.3, 'rgba(92,98,110,0.7)')
  gradient.addColorStop(0.55, 'rgba(64,68,78,0.72)')
  gradient.addColorStop(0.64, 'rgba(18,18,20,0.95)')
  gradient.addColorStop(0.74, 'rgba(18,18,20,0.95)')
  gradient.addColorStop(0.8, 'rgba(150,30,52,0.7)')
  gradient.addColorStop(0.88, 'rgba(120,26,46,0.62)')
  gradient.addColorStop(0.93, 'rgba(18,18,20,0.95)')
  gradient.addColorStop(0.97, 'rgba(14,14,16,0.92)')
  gradient.addColorStop(1, 'rgba(14,14,16,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)
  const texture = new Texture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

/** Samples world-space vertex positions of every mesh under `root` (every other vertex is plenty for framing). */
function samplePoints(root: Object3D): number[] {
  root.updateMatrixWorld(true)
  const points: number[] = []
  const v = new Vector3()
  root.traverse((o) => {
    const mesh = o as Mesh
    if (!mesh.isMesh) return
    const position = mesh.geometry.getAttribute('position')
    for (let i = 0; i < position.count; i += 2) {
      v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld)
      points.push(v.x, v.y, v.z)
    }
  })
  return points
}

/**
 * Places the camera on `VIEW_DIRECTION` so the projected model fills the frame
 * up to `FIT_MARGIN` and is centred in it. Perspective makes the fit
 * non-linear, so it converges over a few passes.
 */
function fitCamera(camera: PerspectiveCamera, points: number[]) {
  const target = new Vector3()
  const p = new Vector3()
  let distance = 8
  for (let pass = 0; pass < 6; pass++) {
    camera.position.copy(target).addScaledVector(VIEW_DIRECTION, distance)
    camera.lookAt(target)
    camera.updateMatrixWorld()
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
    for (let i = 0; i < points.length; i += 3) {
      p.set(points[i], points[i + 1], points[i + 2]).project(camera)
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x)
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y)
    }
    const halfHeight = Math.tan((camera.fov * Math.PI) / 360) * distance
    const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
    const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1)
    target
      .addScaledVector(right, ((minX + maxX) / 2) * halfHeight * camera.aspect)
      .addScaledVector(up, ((minY + maxY) / 2) * halfHeight)
    distance *= Math.max((maxX - minX) / 2, (maxY - minY) / 2) / FIT_MARGIN
  }
  camera.position.copy(target).addScaledVector(VIEW_DIRECTION, distance)
  camera.lookAt(target)
  camera.updateMatrixWorld()
}

/**
 * A dark photo studio used only as a reflection source: an unlit black room with
 * a few very bright softboxes. Glossy paint then mirrors long, clean highlights
 * (what makes bodywork read as lacquer instead of plastic), while the unlit parts
 * of the room keep the contrast deep.
 */
function createStudio(): Scene {
  const studio = new Scene()
  studio.add(new Mesh(new BoxGeometry(40, 16, 40), new MeshBasicMaterial({ color: 0x262d42, side: BackSide })))
  const softbox = (width: number, height: number, power: number, tint: number, at: [number, number, number]) => {
    const color = new Color(tint).multiplyScalar(power)
    const lamp = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ color }))
    lamp.position.set(...at)
    lamp.lookAt(0, 0, 0)
    studio.add(lamp)
  }
  softbox(22, 10, 8, 0xffffff, [0, 7.6, 0]) // overhead
  softbox(3, 12, 16, 0xfff1dc, [-12, 3, 2]) // long warm strip, left
  softbox(3, 12, 12, 0xdce8ff, [12, 3, -2]) // long cool strip, right
  softbox(18, 3, 12, 0xffffff, [0, 2.5, -14]) // behind, outlines the silhouette
  softbox(8, 4, 3, 0xffffff, [4, 2, 14]) // soft front fill
  return studio
}

/** Anisotropic filtering keeps small decals and tyre lettering sharp at the raised angle. */
function sharpenTextures(root: Object3D, anisotropy: number) {
  root.traverse((o) => {
    const mesh = o as Mesh
    if (!mesh.isMesh) return
    const materials: Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const material of materials)
      for (const value of Object.values(material)) if (value instanceof Texture) value.anisotropy = anisotropy
  })
}

/** Fine speckle for the rubber, tiled over the tyre so the sidewall and shoulder are not a flat black. */
function createRubberBump(): DataTexture {
  const size = 256
  const data = new Uint8Array(size * size)
  for (let i = 0; i < data.length; i++) data[i] = 96 + Math.random() * 120
  const texture = new DataTexture(data, size, size, RedFormat)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.repeat.set(36, 36)
  texture.needsUpdate = true
  return texture
}

/**
 * Surface tuning on top of the exported materials. The carbon albedo is nearly black, so the floor, wings and
 * bargeboards drop out as flat dark shapes: lift it and put a gloss coat over the weave so the studio softboxes
 * slide across it like they do on the reference render. Tyres get a lighter, satin rubber with a speckle bump.
 */
function tuneMaterials(root: Object3D, anisotropy: number) {
  const rubberBump = createRubberBump()
  rubberBump.anisotropy = anisotropy
  root.traverse((o) => {
    const mesh = o as Mesh
    if (!mesh.isMesh) return
    const materials: Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const material of materials) {
      const lit = material as MeshPhysicalMaterial
      // Livery decals and plain panels keep their pigment: the exported specular was washing red and yellow to pink and peach.
      if (/^(redbull_decals|redbull_detail|redbull_color|generics2|redbull_number)/.test(lit.name) && lit.isMeshPhysicalMaterial) lit.specularIntensity = 0.35
      if (lit.name.startsWith('redbull_carbon')) {
        lit.color.setScalar(CARBON_LIFT)
        if (lit.isMeshPhysicalMaterial) {
          lit.clearcoat = 0.7
          lit.clearcoatRoughness = 0.18
        }
      } else if (lit.name === 'sidewall.007') {
        lit.specularIntensity = 0.3
        lit.color.setScalar(RUBBER_LIFT)
        lit.roughness = 0.5
        lit.bumpMap = rubberBump
        lit.bumpScale = 1.4
        lit.needsUpdate = true
      }
    }
  })
}

/**
 * Builds the live RB22 for the route transition: transparent canvas, a dark
 * softbox studio for reflections (no HDR download), a shadow-casting key light, a
 * cool rim light and a shadow catcher under the car, drawn at up to 2x for smooth
 * edges. Nothing is drawn until `render` is called, so the context costs no GPU
 * time while idle.
 */
export async function createCarScene(canvas: HTMLCanvasElement, modelUrl: string): Promise<CarScene> {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = NeutralToneMapping
  renderer.toneMappingExposure = 1.0
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFSoftShadowMap

  const scene = new Scene()
  const pmrem = new PMREMGenerator(renderer)
  const studio = createStudio()
  const environment = pmrem.fromScene(studio, 0.03).texture
  scene.environment = environment
  scene.environmentIntensity = 0.85
  await yieldToPage()

  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.loadAsync(modelUrl)
  await yieldToPage()

  // Yaw about the car's own vertical axis: centre the model's footprint on the pivot.
  const pivot = new Group()
  const model = gltf.scene
  scene.add(pivot)
  pivot.add(model)
  const wheels: Object3D[] = []
  model.traverse((o) => {
    // Only the wheel node itself (wheel-xp-yn, ...), not the per-material meshes inside it, which would spin twice over.
    if (/^wheel-x[pn]-y[pn]$/.test(o.name)) wheels.push(o)
    const mesh = o as Mesh
    if (mesh.isMesh) mesh.castShadow = true
  })
  sharpenTextures(model, renderer.capabilities.getMaxAnisotropy())
  tuneMaterials(model, renderer.capabilities.getMaxAnisotropy())
  await yieldToPage()
  const points = samplePoints(model)
  let sx = 0, sz = 0
  for (let i = 0; i < points.length; i += 3) { sx += points[i]; sz += points[i + 2] }
  model.position.set(-sx / (points.length / 3), 0, -sz / (points.length / 3))

  // Shadow catcher on the car's ground plane, plus the lights that cast onto it.
  const box = new Box3().setFromObject(model)
  const size = box.getSize(new Vector3())
  const reach = Math.max(size.x, size.z)
  const ground = new Mesh(new PlaneGeometry(reach * 3, reach * 3), new ShadowMaterial({ opacity: 0.55 }))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = box.min.y
  ground.receiveShadow = true
  scene.add(ground)

  const key = new DirectionalLight(0xffffff, 0.9)
  key.position.set(-reach * 0.8, reach * 1.4, reach * 0.7)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.radius = 5
  key.shadow.bias = -0.0004
  const cover = reach * 0.75
  Object.assign(key.shadow.camera, { left: -cover, right: cover, top: cover, bottom: -cover, near: 0.1, far: reach * 6 })
  const rim = new DirectionalLight(0x8fb4ff, 1.4)
  rim.position.set(-reach, reach * 0.5, -reach * 1.1)
  // A low light from the front-left skims across the floor and the wing surfaces, bringing out the carbon weave.
  const kicker = new DirectionalLight(0xe4ecff, 0.8)
  kicker.position.set(-reach * 1.2, reach * 0.22, reach)
  scene.add(key, rim, kicker)

  const camera = new PerspectiveCamera(32, 1, 0.1, 100)
  const fitted = samplePoints(model)
  fitCamera(camera, fitted)

  // The car faces +Z, so the two wheels furthest back along Z are the driven rear axle.
  model.updateMatrixWorld(true)
  const wheelZ = new Map(wheels.map((w) => [w, w.getWorldPosition(new Vector3()).z]))
  const middleZ = [...wheelZ.values()].reduce((a, b) => a + b, 0) / wheelZ.size
  const rearWheels = new Set(wheels.filter((w) => (wheelZ.get(w) ?? 0) < middleZ))

  const drive = { spin: 0, rearSpin: 0, yaw: 0 }
  /** Each wheel's current speed in rad/s: it follows the commanded speed with some inertia. */
  const wheelSpeed = new Map<Object3D, number>()

  // One motion-blur disc per wheel, laid on the sidewall that faces the camera (for the wheels on the far side of the car
  // that is the inner face; on the outer face it would sit behind the tyre and peek out beside it like a second, loose
  // wheel) and fading in with that wheel's own speed. Its centre is the wheel's axle and its radius the tyre's, so it
  // stays concentric with the tyre.
  const blurTexture = createWheelBlurTexture()
  const blurDiscs = new Map<Object3D, Mesh>()
  for (const wheel of wheels) {
    const worldBox = new Box3().setFromObject(wheel)
    const low = wheel.worldToLocal(worldBox.min.clone())
    const high = wheel.worldToLocal(worldBox.max.clone())
    const radius = Math.max(Math.abs(high.y - low.y), Math.abs(high.z - low.z)) / 2
    const towardCamera = wheel.worldToLocal(camera.position.clone()).x
    const side = towardCamera < 0 ? -1 : 1
    const faceX = side * (Math.abs(high.x - low.x) / 2 + radius * 0.01)
    const disc = new Mesh(
      new CircleGeometry(radius, 64),
      new MeshBasicMaterial({ map: blurTexture, transparent: true, opacity: 0, depthWrite: false, side: DoubleSide, toneMapped: false }),
    )
    disc.rotation.y = Math.PI / 2
    disc.position.set((high.x + low.x) / 2 + faceX, (high.y + low.y) / 2, (high.z + low.z) / 2)
    disc.visible = false
    disc.renderOrder = 2
    wheel.add(disc)
    blurDiscs.set(wheel, disc)
  }

  const resize = () => {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) return
    // Render at up to 2x and let the browser downscale: smoother edges and crisper decals than 1x MSAA.
    renderer.setPixelRatio(Math.max(1, Math.min(2, MAX_RENDER_WIDTH / width)))
    renderer.setSize(width, height, false)
    if (Math.abs(camera.aspect - width / height) > 0.001) {
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      fitCamera(camera, fitted)
    }
  }
  resize()

  // Compile every shader and upload every texture and the shadow map now, while the page is idle, by drawing one
  // frame into the hidden canvas. Otherwise all of that lands on the first frame of the first transition.
  const textures = new Set<Texture>()
  model.traverse((o) => {
    const mesh = o as Mesh
    if (!mesh.isMesh) return
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      for (const value of Object.values(material)) if ((value as Texture | null)?.isTexture) textures.add(value as Texture)
    }
  })
  for (const texture of textures) {
    renderer.initTexture(texture) // one upload per slice of time instead of all of them inside one frame
    await yieldToPage()
  }
  await renderer.compileAsync(scene, camera)
  await yieldToPage()
  renderer.render(scene, camera)

  return {
    drive,
    resize,
    rearSmokeAnchors() {
      const yaw = pivot.rotation.y
      pivot.rotation.y = 0
      scene.updateMatrixWorld(true)
      const project = (p: Vector3) => {
        const ndc = p.clone().project(camera)
        return { x: (ndc.x + 1) / 2, y: (1 - ndc.y) / 2 }
      }
      const points = [...rearWheels].map((wheel) => {
        const contact = wheel.getWorldPosition(new Vector3())
        contact.y = box.min.y
        return project(contact)
      })
      // "behind" = the screen-space direction of the car's -Z axis, as a unit vector in canvas-fraction units
      const origin = new Vector3(0, box.min.y, 0)
      const a = project(origin)
      const b = project(origin.clone().add(new Vector3(0, 0, -reach * 0.25)))
      const aspect = camera.aspect
      const dx = (b.x - a.x) * aspect
      const dy = b.y - a.y
      const len = Math.hypot(dx, dy) || 1
      pivot.rotation.y = yaw
      scene.updateMatrixWorld(true)
      return { points, behind: { x: dx / len / aspect, y: dy / len } }
    },
    render(dt) {
      // Forward rolling: the wheel top moves toward +Z, the way the car faces. Capped so fast spin never strobes backwards.
      // A wheel has inertia: its speed eases toward the commanded one instead of jumping to it, so a car that
      // appears at 5,000 px/s or a burnout that starts mid-frame spins the tyre up smoothly, and per-frame noise in
      // the commanded speed never reaches the tyre.
      const response = 1 - Math.exp(-dt * WHEEL_RESPONSE)
      for (const wheel of wheels) {
        const target = drive.spin + (rearWheels.has(wheel) ? drive.rearSpin : 0)
        const speed = (wheelSpeed.get(wheel) ?? 0) + (target - (wheelSpeed.get(wheel) ?? 0)) * response
        wheelSpeed.set(wheel, speed)
        wheel.rotation.x += Math.min(speed * dt, MAX_WHEEL_STEP)
        // Any wheel that turns too fast to read, front or rear, fades into its own smear disc.
        const blur = Math.min(1, Math.max(0, (speed - BLUR_FROM_SPIN) / (FULL_BLUR_SPIN - BLUR_FROM_SPIN))) * MAX_BLUR_OPACITY
        const disc = blurDiscs.get(wheel)
        if (!disc) continue
        disc.visible = blur > 0.01
        ;(disc.material as MeshBasicMaterial).opacity = blur
      }
      pivot.rotation.y = drive.yaw
      renderer.render(scene, camera)
    },
    dispose() {
      scene.traverse((o) => {
        const mesh = o as Mesh
        if (!mesh.isMesh) return
        mesh.geometry.dispose()
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        for (const material of materials) {
          for (const value of Object.values(material)) {
            if (value && typeof (value as { dispose?: unknown }).dispose === 'function') (value as { dispose(): void }).dispose()
          }
          material.dispose()
        }
      })
      studio.traverse((o) => {
        const mesh = o as Mesh
        if (!mesh.isMesh) return
        mesh.geometry.dispose()
        ;(mesh.material as Material).dispose()
      })
      key.shadow.map?.dispose()
      environment.dispose()
      pmrem.dispose()
      renderer.dispose()
    },
  }
}
