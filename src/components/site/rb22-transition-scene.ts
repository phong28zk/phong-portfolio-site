import {
  NeutralToneMapping,
  BackSide,
  Box3,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  MathUtils,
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
import { createTyreSkin } from './tyre-compound'
import type { TyreCompound, TyreSkin } from './tyre-compound'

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

/** A shape painted on the ground: its corners in canvas fractions (0..1, y down), already in perspective. */
export type GroundPolygon = { x: number; y: number }[]
export interface PitLaneMarkings {
  /** The lane's concrete, a faint fill so the car has a floor to stand on. */
  surface: GroundPolygon[]
  /** Slab joints across the lane. */
  seams: GroundPolygon[]
  /** White lane edges (garage side and fast-lane outer edge). */
  edges: GroundPolygon[]
  /** Dashes of the white line between the working lane and the fast lane. */
  divider: GroundPolygon[]
  /** Yellow pit box: a stripe down each side with a corner at each wheel. */
  box: GroundPolygon[]
}

/** Handle returned by `createCarScene`; the transition drives `drive` and calls `render` each tick. */
export interface CarScene {
  /**
   * Animated by the timeline: wheel spin in rad/s (all four wheels, the rolling speed), extra wheelspin on the
   * two rear wheels in rad/s (the driven axle breaking traction), body yaw in rad, and the tyre change in 0..1
   * (0 = the old tyres on, 1 = the new ones on; every value in between is a pose, so it can be scrubbed).
   */
  drive: { spin: number; rearSpin: number; yaw: number; swap: number }
  /** Chooses the compound of the fresh tyres for the next change; the tyres coming off are always worn Softs. */
  prepareTyres(compound: TyreCompound): void
  /**
   * Where the rear tyres touch the ground and which way "behind the car" points, as fractions of the canvas
   * (0..1, y down), for the car square-on (yaw 0). Lets the page place tyre smoke on the real contact patches.
   */
  rearSmokeAnchors(): { points: { x: number; y: number }[]; behind: { x: number; y: number } }
  /**
   * The pit lane painted on the car's ground plane (the tyres' contact height), projected for the car at rest
   * (yaw 0): concrete, slab joints, lane edges, the dashed fast-lane line and the pit box with a corner at each
   * wheel, as ground polygons with real width, so they foreshorten like paint on the floor.
   */
  pitLaneMarkings(): PitLaneMarkings
  /** Draws one frame. `dt` is the elapsed time in seconds. */
  render(dt: number): void
  /** Re-reads the canvas CSS size (call on window resize). */
  resize(): void
  dispose(): void
}

/**
 * A tyre turning faster than the frame rate can follow strobes: the sidewall lettering and the hub jump a different
 * angle every frame, so it looks loose on its axle (and worse at 30 fps than at 60). So the angle a wheel visibly
 * turns is limited as a speed, not per frame, which keeps the look the same at any frame rate. Beyond that the speed is
 * shown the way a camera shows it: the sidewall texture is smeared around the wheel (the lettering and the marking band
 * melt into a steady ring) and a motion-blur disc over the rim sells the rest.
 */
const MAX_VISIBLE_SPIN = 8
/** Never turn a wheel more than this per frame (about 17 degrees), whatever the frame time. */
const MAX_WHEEL_STEP = 0.3
/** How fast a wheel's speed eases toward the commanded one, per second (time constant about 70 ms). */
const WHEEL_RESPONSE = 14
/** Wheel speed (rad/s) from which the sidewall smear starts, and at which it is complete. */
const SMEAR_FROM_SPIN = 2.5
const FULL_SMEAR_SPIN = 14
/** Wheel speed (rad/s) at which the rim disc starts to show, and at which it is fully opaque. */
const BLUR_FROM_SPIN = 18
const FULL_BLUR_SPIN = 90
const MAX_BLUR_OPACITY = 0.88

/** Which stage of its own change a wheel is in (see `poseTyres`): the old tyre is off by 45%, the new one starts at 55%. */
const OLD_TYRE_OFF_BY = 0.45
const NEW_TYRE_ON_FROM = 0.55
/** Each corner starts its change this much later (share of the whole 0..1) than the nearer one. */
const SWAP_STAGGER = 0.09
/** How far (metres) a tyre travels sideways off the hub. */
const SWAP_TRAVEL = 0.95
/** How scuffed the tyres on the car when it arrives look (0..1). */
const OLD_TYRE_WEAR = 0.9

/**
 * Radial smear for the wheel's rim region only (the hub, the spokes and the rim lip): the tyre's own sidewall carries its
 * motion blur, so this fades out where the sidewall starts.
 */
function createWheelBlurTexture(): Texture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  gradient.addColorStop(0, 'rgba(26,28,34,0.9)')
  gradient.addColorStop(0.16, 'rgba(34,36,44,0.86)')
  gradient.addColorStop(0.28, 'rgba(92,98,110,0.74)')
  gradient.addColorStop(0.5, 'rgba(64,68,78,0.78)')
  gradient.addColorStop(0.64, 'rgba(20,22,30,0.92)')
  gradient.addColorStop(0.69, 'rgba(14,14,18,0.92)')
  gradient.addColorStop(0.73, 'rgba(14,14,18,0)')
  gradient.addColorStop(1, 'rgba(14,14,18,0)')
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

/** Colour of the T-Cam fin on top of the airbox (the exported livery has it lime yellow). */
const T_CAM_COLOUR = '#08090b'

/**
 * The nose cone's yellow zone has black patches printed on the decal sheet (the panel around the Ford and RB badges). Inside
 * these rectangles of the sheet (texture UV space) every black texel is painted the nose yellow, the paint texture's own
 * yellow; the badges keep their colours.
 */
const NOSE_BLACK_ZONES = [
  { u: [0.79, 1.0], v: [0.3, 0.6] },
  { u: [0.87, 1.0], v: [0.0, 0.1] },
] as const
const NOSE_YELLOW = '#e6a600'

function clearNoseBlack(material: MeshPhysicalMaterial) {
  const inZone = NOSE_BLACK_ZONES.map(
    ({ u, v }) => `( noseUv.x > ${u[0].toFixed(3)} && noseUv.x < ${u[1].toFixed(3)} && noseUv.y > ${v[0].toFixed(3)} && noseUv.y < ${v[1].toFixed(3)} )`,
  ).join(' || ')
  const yellow = new Color(NOSE_YELLOW) // already in the linear working space
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      /* glsl */ `#include <map_fragment>
      #ifdef USE_MAP
        vec2 noseUv = fract( vMapUv );
        if ( ${inZone} ) {
          float noseBlack = 1.0 - smoothstep( 0.02, 0.12, max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( ${yellow.r.toFixed(4)}, ${yellow.g.toFixed(4)}, ${yellow.b.toFixed(4)} ), noseBlack );
        }
      #endif`,
    )
  }
  material.customProgramCacheKey = () => 'decal-nose-clear'
  material.needsUpdate = true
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
      if (lit.name.startsWith('redbull_decals')) clearNoseBlack(lit)
      // The T-Cam fin on top of the airbox is the only thing on this material: black instead of the exported lime.
      if (lit.name.startsWith('redbull_color')) lit.color.set(T_CAM_COLOUR)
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

  const drive = { spin: 0, rearSpin: 0, yaw: 0, swap: 0 }
  /** Each wheel's current speed in rad/s: it follows the commanded speed with some inertia. */
  const wheelSpeed = new Map<Object3D, number>()

  // Tyre change. Every corner carries two wheels at the same place: the fitted one (the exported tyre, shown worn) and a
  // spare that starts hidden and sideways off the hub. Each has its own sidewall material, so the compound and the wear
  // can differ. `poseTyres` slides the fitted wheel off and the spare on from `drive.swap`.
  interface Corner {
    fitted: Object3D
    spare: Object3D
    fittedSkin: TyreSkin | null
    spareSkin: TyreSkin | null
    rest: Vector3
    outward: Vector3
    order: number
  }
  const skinOf = (wheel: Object3D): TyreSkin | null => {
    let skin: TyreSkin | null = null
    wheel.traverse((o) => {
      const mesh = o as Mesh
      if (!mesh.isMesh || Array.isArray(mesh.material) || mesh.material.name !== 'sidewall.007') return
      skin ??= createTyreSkin(mesh.material as MeshPhysicalMaterial)
      mesh.material = skin.material
    })
    return skin
  }
  const corners: Corner[] = wheels.map((fitted) => {
    const spare = fitted.clone()
    spare.name = `${fitted.name}-spare`
    spare.visible = false
    fitted.parent?.add(spare)
    // "Outward" is the car's lateral axis (world X, the car faces +Z) pointing away from the middle, in the wheel's parent frame.
    const at = fitted.getWorldPosition(new Vector3())
    const lateral = new Vector3(Math.sign(at.x) || 1, 0, 0)
    const parent = fitted.parent ?? model
    const outward = parent.worldToLocal(at.clone().add(lateral)).sub(parent.worldToLocal(at.clone()))
    return { fitted, spare, fittedSkin: skinOf(fitted), spareSkin: skinOf(spare), rest: fitted.position.clone(), outward, order: 0 }
  })
  // The corner nearest the camera is serviced first.
  ;[...corners]
    .sort((a, b) => camera.position.distanceTo(a.fitted.getWorldPosition(new Vector3())) - camera.position.distanceTo(b.fitted.getWorldPosition(new Vector3())))
    .forEach((corner, i) => { corner.order = i })
  const allWheels = corners.flatMap((c) => [c.fitted, c.spare])
  const skins = new Map<Object3D, TyreSkin | null>(corners.flatMap((c) => [[c.fitted, c.fittedSkin], [c.spare, c.spareSkin]] as const))
  const rearAll = new Set(corners.filter((c) => rearWheels.has(c.fitted)).flatMap((c) => [c.fitted, c.spare]))

  const prepareTyres = (compound: TyreCompound) => {
    for (const c of corners) {
      c.fittedSkin?.setCompound('soft', OLD_TYRE_WEAR)
      c.spareSkin?.setCompound(compound, 0)
    }
  }
  /** Poses every corner for `progress` 0..1: old tyre slides out, new one slides in, nearer corners first. */
  const poseTyres = (progress: number) => {
    const span = 1 - SWAP_STAGGER * (corners.length - 1)
    for (const c of corners) {
      const q = MathUtils.clamp((progress - c.order * SWAP_STAGGER) / span, 0, 1)
      const off = MathUtils.clamp(q / OLD_TYRE_OFF_BY, 0, 1)
      const on = MathUtils.clamp((q - NEW_TYRE_ON_FROM) / (1 - NEW_TYRE_ON_FROM), 0, 1)
      c.fitted.visible = off < 1
      c.spare.visible = on > 0
      c.fitted.position.copy(c.rest).addScaledVector(c.outward, off * off * SWAP_TRAVEL)
      c.spare.position.copy(c.rest).addScaledVector(c.outward, (1 - on) ** 3 * SWAP_TRAVEL)
    }
  }
  prepareTyres('soft')

  // One motion-blur disc per wheel, laid on the sidewall that faces the camera (for the wheels on the far side of the car
  // that is the inner face; on the outer face it would sit behind the tyre and peek out beside it like a second, loose
  // wheel) and fading in with that wheel's own speed. Its centre is the wheel's axle and its radius the tyre's, so it
  // stays concentric with the tyre. The spare wheels are cloned before this, so each disc is its own.
  const blurTexture = createWheelBlurTexture()
  const blurDiscs = new Map<Object3D, Mesh>()
  for (const wheel of allWheels) {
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
  // Everything that is hidden until a transition needs it (the spare wheels, the rim discs) is shown for this one pass, so
  // its shader program compiles now and not on the first frame it appears.
  for (const wheel of allWheels) wheel.visible = true
  for (const disc of blurDiscs.values()) disc.visible = true
  await renderer.compileAsync(scene, camera)
  await yieldToPage()
  renderer.render(scene, camera)
  for (const disc of blurDiscs.values()) disc.visible = false
  poseTyres(0)

  return {
    drive,
    resize,
    prepareTyres,
    rearSmokeAnchors() {
      const yaw = pivot.rotation.y
      pivot.rotation.y = 0
      poseTyres(0) // the fitted wheels at their hubs, wherever the last run left them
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
    pitLaneMarkings() {
      const yaw = pivot.rotation.y
      pivot.rotation.y = 0
      poseTyres(0)
      scene.updateMatrixWorld(true)
      // The ground is where the tyres actually touch, not the model's lowest vertex.
      const y = Math.min(...corners.map(({ fitted }) => new Box3().setFromObject(fitted).min.y))
      const project = (x: number, z: number) => {
        const ndc = new Vector3(x, y, z).project(camera)
        return { x: (ndc.x + 1) / 2, y: (1 - ndc.y) / 2 }
      }
      /** A painted stripe `width` metres wide from (x1, z1) to (x2, z2), as a ground quad. */
      const stripe = (x1: number, z1: number, x2: number, z2: number, width: number): GroundPolygon => {
        const len = Math.hypot(x2 - x1, z2 - z1) || 1
        const nx = (-(z2 - z1) / len) * (width / 2)
        const nz = ((x2 - x1) / len) * (width / 2)
        return [project(x1 + nx, z1 + nz), project(x2 + nx, z2 + nz), project(x2 - nx, z2 - nz), project(x1 - nx, z1 - nz)]
      }
      const polyline = (points: [number, number][], width: number) =>
        points.slice(1).map(([x, z], i) => stripe(points[i][0], points[i][1], x, z, width))
      // The car faces +Z with its middle on the origin; the camera sits on the +X side, so the fast lane is nearest.
      const half = size.x / 2
      const far = reach * 2.4
      // Pit box geometry first; every lane line is then set a clear gap outside it, so they never touch.
      const BOX_OFFSET = 0.12 // stripe centre outside the tyre's outer face
      const BOX_LEG = 0.6 // how far each wheel corner reaches out from the side stripe
      const STRIPE = 0.1
      const boxOuter = half + BOX_OFFSET + BOX_LEG + STRIPE
      const lane = boxOuter + 0.55
      // The far side is foreshortened, so the same gap there shrinks to a few pixels and the far edge ran into the far
      // box corners and the far tyres; it sits further out.
      const farEdge = boxOuter + 1.6
      const fastEdge = lane + half * 3
      const markings: PitLaneMarkings = {
        surface: [[project(-farEdge, -far), project(-farEdge, far), project(fastEdge, far), project(fastEdge, -far)]],
        seams: [],
        edges: [stripe(-farEdge, -far, -farEdge, far, STRIPE), stripe(fastEdge, -far, fastEdge, far, STRIPE)],
        divider: [],
        box: [],
      }
      // Concrete slab joints across the lane, and the dashed fast-lane line.
      for (let z = -far; z <= far; z += 2.6) markings.seams.push(stripe(-farEdge, z, fastEdge, z, 0.025))
      for (let z = -far; z < far; z += 2) markings.divider.push(stripe(lane, z, lane, z + 1, STRIPE))
      // The box: one stripe down each side of the car, turning outward at each wheel into the corner the crew works
      // from, the front corner chamfered (as painted in a real pit box).
      for (const side of [-1, 1]) {
        const zs = corners.map(({ fitted }) => fitted.getWorldPosition(new Vector3())).filter((p) => Math.sign(p.x) === side).map((p) => p.z)
        if (zs.length < 2) continue
        const front = Math.max(...zs)
        const rear = Math.min(...zs)
        const x = side * (half + BOX_OFFSET)
        const leg = side * BOX_LEG
        markings.box.push(
          ...polyline([[x + leg, rear], [x, rear], [x, front - 0.35], [x + side * 0.35, front], [x + leg, front]], STRIPE),
          // a short tick on the end of each corner, square to the tyre
          stripe(x + leg, rear - 0.25, x + leg, rear + 0.25, STRIPE),
          stripe(x + leg, front - 0.25, x + leg, front + 0.25, STRIPE),
        )
      }
      pivot.rotation.y = yaw
      scene.updateMatrixWorld(true)
      return markings
    },
    render(dt) {
      // Forward rolling: the wheel top moves toward +Z, the way the car faces. Capped so fast spin never strobes backwards.
      // A wheel has inertia: its speed eases toward the commanded one instead of jumping to it, so a car that
      // appears at 5,000 px/s or a burnout that starts mid-frame spins the tyre up smoothly, and per-frame noise in
      // the commanded speed never reaches the tyre.
      const response = 1 - Math.exp(-dt * WHEEL_RESPONSE)
      for (const wheel of allWheels) {
        const target = drive.spin + (rearAll.has(wheel) ? drive.rearSpin : 0)
        const speed = (wheelSpeed.get(wheel) ?? 0) + (target - (wheelSpeed.get(wheel) ?? 0)) * response
        wheelSpeed.set(wheel, speed)
        // The wheel shows at most MAX_VISIBLE_SPIN of its speed; the rest is shown as blur (below).
        wheel.rotation.x += Math.min(Math.min(speed, MAX_VISIBLE_SPIN) * dt, MAX_WHEEL_STEP)
        skins.get(wheel)?.setSmear(MathUtils.smoothstep(speed, SMEAR_FROM_SPIN, FULL_SMEAR_SPIN))
        const blur = MathUtils.smoothstep(speed, BLUR_FROM_SPIN, FULL_BLUR_SPIN) * MAX_BLUR_OPACITY
        const disc = blurDiscs.get(wheel)
        if (!disc) continue
        disc.visible = blur > 0.01
        ;(disc.material as MeshBasicMaterial).opacity = blur
      }
      poseTyres(drive.swap)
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
