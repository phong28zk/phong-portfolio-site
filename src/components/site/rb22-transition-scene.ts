import {
  ACESFilmicToneMapping,
  DirectionalLight,
  Group,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three'
import type { Mesh, Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

/** Front-right view, nose to the lower-left (the heading the transition's dive and launch were choreographed for); lower and more side-on than a showroom three-quarter so the nose reads further left. */
const VIEW_DIRECTION = new Vector3(1, 0.26, 0.34).normalize()
/** Share of the half-frame the car may fill; the rest leaves room for the yaw swing and the wheels. */
const FIT_MARGIN = 0.74

/** Handle returned by `createCarScene`; the transition drives `drive` and calls `render` each tick. */
export interface CarScene {
  /** Animated by the timeline: wheel spin in rad/s and body yaw in rad. */
  drive: { spin: number; yaw: number }
  /** Draws one frame. `dt` is the elapsed time in seconds. */
  render(dt: number): void
  /** Re-reads the canvas CSS size (call on window resize). */
  resize(): void
  dispose(): void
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
 * Builds the live RB22 for the route transition: transparent canvas, image-based
 * lighting from a procedural room (no HDR download), a key light and a cool rim
 * light so the dark car separates from the navy panel. Nothing is drawn until
 * `render` is called, so the context costs no GPU time while idle.
 */
export async function createCarScene(canvas: HTMLCanvasElement, modelUrl: string): Promise<CarScene> {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.5

  const scene = new Scene()
  const pmrem = new PMREMGenerator(renderer)
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = environment

  const key = new DirectionalLight(0xffffff, 2.2)
  key.position.set(-6, 10, 9)
  const rim = new DirectionalLight(0x8fb4ff, 3)
  rim.position.set(-9, 5, -10)
  scene.add(key, rim)

  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.loadAsync(modelUrl)

  // Yaw about the car's own vertical axis: centre the model's footprint on the pivot.
  const pivot = new Group()
  const model = gltf.scene
  scene.add(pivot)
  pivot.add(model)
  const wheels: Object3D[] = []
  model.traverse((o) => {
    if (o.name.startsWith('wheel-')) wheels.push(o)
  })
  const points = samplePoints(model)
  let sx = 0, sz = 0
  for (let i = 0; i < points.length; i += 3) { sx += points[i]; sz += points[i + 2] }
  model.position.set(-sx / (points.length / 3), 0, -sz / (points.length / 3))

  const camera = new PerspectiveCamera(32, 1, 0.1, 100)
  const fitted = samplePoints(model)
  fitCamera(camera, fitted)

  const drive = { spin: 0, yaw: 0 }

  const resize = () => {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height, false)
    if (Math.abs(camera.aspect - width / height) > 0.001) {
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      fitCamera(camera, fitted)
    }
  }
  resize()

  return {
    drive,
    resize,
    render(dt) {
      // Forward rolling: the wheel top moves toward +Z, the way the car faces.
      for (const wheel of wheels) wheel.rotation.x += drive.spin * dt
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
      environment.dispose()
      pmrem.dispose()
      renderer.dispose()
    },
  }
}
