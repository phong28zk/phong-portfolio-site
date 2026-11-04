// Seekable pit-stop scene for the route-transition video. Nothing here runs on the live site:
// scripts/pitstop/render-pitstop.mjs opens pitstop-scene.html in headless Chromium, calls
// window.setTime(t) for each frame and encodes the screenshots.
//
// Everything is deterministic in `a` (animation time, seconds). Video time `t` maps to `a` through a speed
// profile that slows the clip down around the tyre contact (the "speed ramp"). Distances are in units of the
// car length L, so the layout does not depend on the model's export scale.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

const q = new URLSearchParams(location.search)
const W = Number(q.get('w') || 1920)
const H = Number(q.get('h') || 1080)
const MODEL = q.get('model')
const PORTRAIT = H > W
document.documentElement.style.setProperty('--w', `${W}px`)
document.documentElement.style.setProperty('--h', `${H}px`)

const NAVY = 0x101b37
const GOLD = 0xeeb300
const RED = 0xdb0a40
const STOP_TIME = 2.14 // stylised stop time shown on the stopwatch, not a measurement

// ---------- timing ----------
const A_END = 2.9
const clamp01 = (x) => Math.min(1, Math.max(0, x))
const seg = (a, a0, a1) => clamp01((a - a0) / (a1 - a0))
const smooth = (x) => x * x * (3 - 2 * x)
const easeOut = (x) => 1 - (1 - x) ** 3
const easeIn = (x) => x * x * x
const lerp = (x, y, k) => x + (y - x) * k
// video seconds per animation second: baseline a little quicker than real time, slow around the contact
const pace = (a) => 0.9 + 1.4 * smooth(seg(a, 0.92, 0.98)) * (1 - smooth(seg(a, 1.12, 1.2)))
const TABLE_STEP = 0.0005
const table = [0]
for (let a = 0; a < A_END; a += TABLE_STEP) table.push(table[table.length - 1] + pace(a + TABLE_STEP / 2) * TABLE_STEP)
const DURATION = table[table.length - 1]
function animTime(t) {
  let lo = 0, hi = table.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (table[mid] < t) lo = mid + 1
    else hi = mid
  }
  return Math.min(A_END, lo * TABLE_STEP)
}
const rnd = (i) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

// ---------- renderer, light, floor ----------
const stage = document.getElementById('stage')
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(1)
renderer.setSize(W, H)
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.05
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
stage.insertBefore(renderer.domElement, stage.firstChild)

const scene = new THREE.Scene()
scene.background = new THREE.Color(0x070c1c)
// fog distances are set below, once the car length is known
const pmrem = new THREE.PMREMGenerator(renderer)
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
scene.environmentIntensity = 0.7

const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await loader.loadAsync(MODEL)
const model = gltf.scene
scene.add(model)

// Car frame: centre the footprint, ground at y = 0, nose toward +Z.
const rawBox = new THREE.Box3().setFromObject(model)
const rawSize = rawBox.getSize(new THREE.Vector3())
const L = rawSize.z
const centre = rawBox.getCenter(new THREE.Vector3())
model.position.set(-centre.x, -rawBox.min.y, -centre.z)
model.updateMatrixWorld(true)
const sc = (v) => v * L // lengths in car lengths -> scene units
scene.fog = new THREE.Fog(0x070c1c, sc(3), sc(10))

// Wheels become independent so each can be swapped.
const wheelNodes = []
model.traverse((o) => { if (/^wheel-x[pn]-y[pn]$/.test(o.name)) wheelNodes.push(o) })
if (wheelNodes.length !== 4) throw new Error(`expected 4 wheel nodes, found ${wheelNodes.length}`)
const wheels = wheelNodes.map((node) => {
  scene.attach(node)
  const wb = new THREE.Box3().setFromObject(node)
  const base = node.position.clone()
  const radius = (wb.max.y - wb.min.y) / 2
  const halfWidth = (wb.max.x - wb.min.x) / 2
  const side = base.x > 0 ? 1 : -1
  const front = base.z > 0
  const fresh = node.clone(true)
  scene.add(fresh)
  return { old: node, fresh, base, q0: node.quaternion.clone(), radius, halfWidth, side, front, id: node.name }
})
const hw = wheels.reduce((s, w) => s + Math.abs(w.base.x), 0) / 4
const zf = wheels.filter((w) => w.front).reduce((s, w) => s + w.base.z, 0) / 2
const zr = wheels.filter((w) => !w.front).reduce((s, w) => s + w.base.z, 0) / 2
const noseZ = rawSize.z / 2
const tailZ = -rawSize.z / 2
const carShadowers = []
model.traverse((o) => { if (o.isMesh) { o.castShadow = true; carShadowers.push(o) } })
for (const w of wheels) w.fresh.traverse((o) => { if (o.isMesh) o.castShadow = true })

// Floor: dark glossy asphalt with the gold box markings.
function laneTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 2048
  const g = c.getContext('2d')
  g.fillStyle = '#0c1226'
  g.fillRect(0, 0, 2048, 2048)
  g.strokeStyle = 'rgba(238,179,0,0.85)'
  g.lineWidth = 7
  g.setLineDash([])
  g.strokeRect(2048 * 0.5 - 330, 2048 * 0.5 - 760, 660, 1520) // the pit box
  g.lineWidth = 4
  g.setLineDash([40, 34])
  g.beginPath(); g.moveTo(1024, 0); g.lineTo(1024, 2048); g.stroke()
  g.setLineDash([])
  g.strokeStyle = 'rgba(192,198,208,0.35)'
  g.lineWidth = 3
  g.beginPath(); g.moveTo(2048 * 0.5 - 330, 2048 * 0.5 - 330); g.lineTo(2048 * 0.5 + 330, 2048 * 0.5 - 330); g.stroke() // front stop line
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(sc(8), sc(8)),
  new THREE.MeshStandardMaterial({ map: laneTexture(), color: 0x7d869c, roughness: 0.68, metalness: 0.05 }),
)
floor.rotation.x = -Math.PI / 2
floor.receiveShadow = true
scene.add(floor)

const key = new THREE.DirectionalLight(0xffffff, 2.4)
key.position.set(sc(-0.9), sc(1.6), sc(0.9))
key.castShadow = true
key.shadow.mapSize.set(4096, 4096)
key.shadow.radius = 4
key.shadow.bias = -0.0003
Object.assign(key.shadow.camera, { left: sc(-1.3), right: sc(1.3), top: sc(1.3), bottom: sc(-1.3), near: sc(0.2), far: sc(5) })
const rim = new THREE.DirectionalLight(0x8fb4ff, 1.8)
rim.position.set(sc(1), sc(0.7), sc(-1.2))
const warm = new THREE.PointLight(GOLD, 0, sc(2.4), 1.5) // flares gold during the launch smoke
warm.position.set(0, sc(0.2), sc(-0.5))
scene.add(key, rim, warm)

// ---------- crew, jacks, board ----------
const navyMat = new THREE.MeshStandardMaterial({ color: NAVY, roughness: 0.7 })
const suitMat = new THREE.MeshStandardMaterial({ color: 0x182a5c, roughness: 0.65 })
const goldMat = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.45, metalness: 0.2 })
const redMat = new THREE.MeshStandardMaterial({ color: RED, roughness: 0.5 })
const visorMat = new THREE.MeshStandardMaterial({ color: 0x05070d, roughness: 0.15, metalness: 0.6 })
const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa3b4, roughness: 0.35, metalness: 0.8 })
const Y_AXIS = new THREE.Vector3(0, 1, 0)

function limbMesh(radius, material) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 10), material)
  m.castShadow = true
  scene.add(m)
  return m
}
function placeLimb(mesh, a, b) {
  const d = new THREE.Vector3().subVectors(b, a)
  const len = d.length() || 1e-6
  mesh.position.copy(a).addScaledVector(d, 0.5)
  mesh.quaternion.setFromUnitVectors(Y_AXIS, d.divideScalar(len))
  mesh.scale.set(1, len, 1)
}

// Faceless low-poly crew member in navy overalls with gold and red trim; faces +Z in its own frame.
function makeCrew(helmetBand) {
  const fig = new THREE.Group()
  const torso = new THREE.Group()
  torso.position.set(0, sc(0.1), 0)
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(sc(0.04), sc(0.09), 4, 10), suitMat)
  body.position.y = sc(0.07)
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(sc(0.0425), sc(0.0425), sc(0.011), 16, 1, true), goldMat)
  stripe.position.y = sc(0.09)
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(sc(0.038), 16, 12), navyMat)
  helmet.position.y = sc(0.175)
  const visor = new THREE.Mesh(new THREE.BoxGeometry(sc(0.05), sc(0.016), sc(0.03)), visorMat)
  visor.position.set(0, sc(0.178), sc(0.025))
  const band = new THREE.Mesh(new THREE.TorusGeometry(sc(0.0385), sc(0.005), 6, 24), helmetBand)
  band.rotation.x = Math.PI / 2
  band.position.y = sc(0.19)
  torso.add(body, stripe, helmet, visor, band)
  fig.add(torso)
  fig.traverse((o) => { if (o.isMesh) o.castShadow = true })
  scene.add(fig)
  const legs = [limbMesh(sc(0.014), suitMat), limbMesh(sc(0.014), suitMat), limbMesh(sc(0.013), navyMat), limbMesh(sc(0.013), navyMat)]
  const arms = [limbMesh(sc(0.009), suitMat), limbMesh(sc(0.009), suitMat)]
  return { fig, torso, legs, arms }
}
function poseCrew(c, lean) {
  c.torso.rotation.x = lean
  c.fig.updateMatrixWorld(true)
  const w = (x, y, z) => c.fig.localToWorld(new THREE.Vector3(sc(x), sc(y), sc(z)))
  // front leg bent, rear leg kneeling
  placeLimb(c.legs[0], w(0.022, 0.1, 0), w(0.028, 0.055, 0.075))
  placeLimb(c.legs[2], w(0.028, 0.055, 0.075), w(0.03, 0.008, 0.045))
  placeLimb(c.legs[1], w(-0.022, 0.1, 0), w(-0.026, 0.02, -0.01))
  placeLimb(c.legs[3], w(-0.026, 0.02, -0.01), w(-0.028, 0.012, -0.085))
}

// Wheel guns.
const gunners = wheels.map((w) => {
  const crew = makeCrew(w.front ? redMat : goldMat)
  const gun = new THREE.Group()
  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(sc(0.03), sc(0.034), sc(0.085)), new THREE.MeshStandardMaterial({ color: 0x22294a, roughness: 0.4, metalness: 0.5 }))
  const gunNose = new THREE.Mesh(new THREE.CylinderGeometry(sc(0.011), sc(0.013), sc(0.04), 12), steelMat)
  gunNose.rotation.x = Math.PI / 2
  gunNose.position.z = sc(0.06)
  const gunGrip = new THREE.Mesh(new THREE.BoxGeometry(sc(0.016), sc(0.045), sc(0.02)), navyMat)
  gunGrip.position.set(0, sc(-0.035), sc(-0.015))
  gun.add(gunBody, gunNose, gunGrip)
  gun.traverse((o) => { if (o.isMesh) o.castShadow = true })
  scene.add(gun)
  const arms = crew.arms
  return { crew, gun, arms, wheel: w }
})
const FIGURE_OFFSET = 0.27 // gunner stands this far (L) outside the outer tyre face
const GUN_LENGTH_AHEAD = 0.08 // gun origin to nose tip (L)
const GUN_REST_REACH = 0.13 // gun held close to the body between the two tightening passes (L)
// Shoulder joint in world space, following the lean of the torso.
const shoulderOf = (crew, sx) => crew.torso.localToWorld(new THREE.Vector3(sc(sx), sc(0.09), sc(0.02)))

// Jack men and jacks, at nose and tail.
function makeJack() {
  const g = new THREE.Group()
  const base = new THREE.Mesh(new THREE.BoxGeometry(sc(0.11), sc(0.008), sc(0.07)), goldMat)
  base.position.y = sc(0.004)
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(sc(0.009), sc(0.009), 1, 10), steelMat)
  const head = new THREE.Mesh(new THREE.BoxGeometry(sc(0.05), sc(0.01), sc(0.04)), redMat)
  g.add(base, rod, head)
  g.userData = { rod, head }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true })
  scene.add(g)
  return g
}
const jackFront = makeJack()
const jackRear = makeJack()
const jackManFront = makeCrew(redMat)
const jackManRear = makeCrew(goldMat)
const handle = [limbMesh(sc(0.008), steelMat), limbMesh(sc(0.008), steelMat)]

// "Lollipop" board: red STOP while the stop runs, green GO at release.
const lolliPole = new THREE.Mesh(new THREE.CylinderGeometry(sc(0.004), sc(0.004), sc(0.3), 8), steelMat)
const lolliDisc = new THREE.Mesh(new THREE.CylinderGeometry(sc(0.055), sc(0.055), sc(0.006), 28), new THREE.MeshStandardMaterial({ color: RED, roughness: 0.5, emissive: RED, emissiveIntensity: 0.6 }))
lolliDisc.rotation.x = Math.PI / 2
const lollipop = new THREE.Group()
lolliPole.position.y = sc(0.15)
lolliDisc.position.y = sc(0.325)
lollipop.add(lolliPole, lolliDisc)
lollipop.traverse((o) => { if (o.isMesh) o.castShadow = true })
scene.add(lollipop)
const lolliMan = makeCrew(goldMat)

// ---------- sparks and smoke ----------
function dotTexture(soft) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(soft, 'rgba(255,255,255,0.6)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}
const SPARKS_PER_GUN = 40
const sparkCount = SPARKS_PER_GUN * 4
const sparkGeo = new THREE.BufferGeometry()
sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sparkCount * 3), 3))
sparkGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(sparkCount * 3), 3))
const sparks = new THREE.Points(
  sparkGeo,
  new THREE.PointsMaterial({ size: sc(0.014), map: dotTexture(0.25), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }),
)
sparks.frustumCulled = false
scene.add(sparks)
const GUN_WINDOWS = [[0.76, 0.9], [1.12, 1.26]]

const smokeTex = (() => {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  for (let i = 0; i < 26; i++) {
    const x = 128 + (rnd(i * 3.1) - 0.5) * 70
    const y = 128 + (rnd(i * 5.7) - 0.5) * 70
    const r = 24 + rnd(i * 9.3) * 30
    const grad = g.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, 'rgba(255,255,255,0.22)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 256, 256)
  }
  // fade everything to nothing toward the edge so a puff never shows its square
  g.globalCompositeOperation = 'destination-in'
  const mask = g.createRadialGradient(128, 128, 20, 128, 128, 126)
  mask.addColorStop(0, 'rgba(0,0,0,1)')
  mask.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = mask
  g.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(c)
})()
const SMOKE_N = 26
const smokes = Array.from({ length: SMOKE_N }, (_, i) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0, color: new THREE.Color().setHex(0xf0d99a), rotation: rnd(i) * 6.28 }))
  s.visible = false
  scene.add(s)
  return s
})

// ---------- car and camera motion ----------
const ACC = 22 // launch acceleration, in car lengths per second squared
const LAUNCH = 1.45
const carZ = (a) => {
  const arrive = a < 0.5 ? -1.7 * (1 - easeOut(seg(a, 0, 0.5))) : 0
  const launch = a > LAUNCH ? 0.5 * ACC * (a - LAUNCH) ** 2 : 0
  return sc(arrive + launch)
}
const LIFT = 0.032
const carLift = (a) => sc(LIFT) * (smooth(seg(a, 0.55, 0.72)) - smooth(seg(a, 1.3, 1.42)))
const wheelSpin = (a) => {
  // rolling in, still while stopped, then a forward spin kept under 2 rad per frame so it never strobes backwards
  const rolling = carZ(Math.min(a, 0.5)) / (wheels[0].radius || 1)
  const launch = a > LAUNCH ? 105 * (a - LAUNCH) : 0
  return rolling + launch
}

const vec = (x, y, z) => new THREE.Vector3(sc(x), sc(y), sc(z))
const camera = new THREE.PerspectiveCamera(36, W / H, 0.01, 60)
const fovFor = (landscapeVertical) => {
  if (!PORTRAIT) return landscapeVertical
  const hf = 2 * Math.atan(Math.tan((landscapeVertical * Math.PI) / 360) * (16 / 9))
  return (2 * Math.atan((Math.tan(hf / 2) * 0.82) / (W / H)) * 180) / Math.PI
}
const hwL = hw / L, zfL = zf / L, zrL = zr / L
const SHOTS = [
  // overhead wide, the car sliding in
  { from: 0, to: 0.5, p0: [-0.85, 0.7, 1.15], p1: [-0.65, 0.55, 0.95], t0: [0, 0.03, 0.05], t1: [0, 0.03, 0.05], fov: 38 },
  // low, front: jack lifts the nose
  { from: 0.5, to: 0.9, p0: [-0.5, 0.1, zfL + 0.55], p1: [-0.36, 0.12, zfL + 0.4], t0: [0, 0.045, zfL - 0.02], t1: [0, 0.05, zfL - 0.03], fov: 31 },
  // front-right tyre off and on, over the gunner's shoulder
  { from: 0.9, to: 1.15, p0: [hwL + 0.4, 0.11, zfL + 0.42], p1: [hwL + 0.34, 0.1, zfL + 0.36], t0: [hwL, 0.065, zfL], t1: [hwL, 0.065, zfL], fov: 26 },
  // rear-left tyre goes on, guns tighten
  { from: 1.15, to: 1.35, p0: [-hwL - 0.46, 0.09, zrL - 0.32], p1: [-hwL - 0.4, 0.09, zrL - 0.28], t0: [-hwL, 0.065, zrL], t1: [-hwL, 0.065, zrL], fov: 27 },
  // release: high front-right, the board turns green
  { from: 1.35, to: 1.5, p0: [0.55, 0.52, 0.95], p1: [0.5, 0.46, 0.88], t0: [0, 0.1, 0.12], t1: [0, 0.1, 0.2], fov: 34 },
  // launch: low behind the left rear, the car leaves
  { from: 1.5, to: 1.95, p0: [1.0, 0.1, -0.05], p1: [0.95, 0.13, 0.1], t0: [0, 0.08, 0.0], t1: [0, 0.09, 0.55], fov: 36, shake: 0.006 },
  // replay: the tyre change again in slow motion, from higher up (see REPLAY_FROM / REPLAY_SPAN)
  { from: 1.95, to: 2.9, p0: [hwL + 0.5, 0.3, zfL + 0.46], p1: [hwL + 0.38, 0.2, zfL + 0.34], t0: [hwL, 0.06, zfL], t1: [hwL, 0.06, zfL], fov: 26 },
]
const shotAt = (a) => SHOTS.find((s) => a >= s.from && a < s.to) ?? SHOTS[SHOTS.length - 1]
function aimCamera(a) {
  const s = shotAt(a)
  const k = smooth(seg(a, s.from, s.to))
  const p = vec(0, 0, 0).set(lerp(s.p0[0], s.p1[0], k), lerp(s.p0[1], s.p1[1], k), lerp(s.p0[2], s.p1[2], k)).multiplyScalar(L)
  const t = vec(0, 0, 0).set(lerp(s.t0[0], s.t1[0], k), lerp(s.t0[1], s.t1[1], k), lerp(s.t0[2], s.t1[2], k)).multiplyScalar(L)
  if (s.shake) {
    const decay = 1 - seg(a, s.from, s.to)
    const n = (f, o) => Math.sin(a * f + o) + 0.5 * Math.sin(a * f * 2.3 + o * 1.7)
    p.x += sc(s.shake) * decay * n(63, 1)
    p.y += sc(s.shake) * decay * n(71, 2)
  }
  camera.position.copy(p)
  camera.lookAt(t)
  camera.fov = fovFor(s.fov)
  camera.updateProjectionMatrix()
}

// ---------- per-frame update ----------
const qSpin = new THREE.Quaternion()
const qFlat = new THREE.Quaternion()
const AXIS_X = new THREE.Vector3(1, 0, 0)
const AXIS_Z = new THREE.Vector3(0, 0, 1)
const tmpV = new THREE.Vector3()

function placeWheels(a, z, lift) {
  const spin = wheelSpin(a)
  for (const w of wheels) {
    const offOut = easeIn(seg(a, 0.88, 1.04))
    const inS = easeOut(seg(a, 0.98, 1.12))
    // old tyre: slides out and lies down on the track
    qSpin.setFromAxisAngle(AXIS_X, spin)
    w.old.quaternion.copy(qSpin).multiply(w.q0)
    qFlat.setFromAxisAngle(AXIS_Z, -w.side * (Math.PI / 2) * offOut)
    w.old.quaternion.premultiply(qFlat)
    w.old.position.set(
      w.base.x + w.side * sc(0.3) * offOut,
      lerp(w.base.y + lift, w.halfWidth, offOut),
      w.base.z + z,
    )
    w.old.visible = a < 1.1
    // new tyre: arrives from outside onto the hub
    w.fresh.quaternion.copy(qSpin).multiply(w.q0)
    w.fresh.position.set(w.base.x + w.side * sc(0.26) * (1 - inS), w.base.y + lift + sc(0.02) * (1 - inS), w.base.z + z)
    w.fresh.visible = a >= 0.97
  }
}

function placeCrew(a, z, lift) {
  // wheel gunners
  for (const g of gunners) {
    const w = g.wheel
    const loosen = smooth(seg(a, 0.7, 0.76)) * (1 - smooth(seg(a, 0.9, 0.95)))
    const tighten = smooth(seg(a, 1.08, 1.12)) * (1 - smooth(seg(a, 1.26, 1.31)))
    const onNut = Math.max(loosen, tighten)
    // the gunner steps back while the old tyre goes out, and clear of the car at the end
    const stepAway = smooth(seg(a, 1.3, 1.5)) * 0.1
    const outX = Math.abs(w.base.x) + w.halfWidth + sc(FIGURE_OFFSET) + sc(stepAway)
    g.crew.fig.position.set(w.side * outX, 0, w.base.z + z)
    g.crew.fig.rotation.y = w.side > 0 ? -Math.PI / 2 : Math.PI / 2
    poseCrew(g.crew, lerp(0.15, 0.42, onNut))
    // the gun nose is 0.08 L ahead of the gun origin: resting on the nut puts the nose on the outer tyre face
    const reach = lerp(sc(GUN_REST_REACH), sc(FIGURE_OFFSET - GUN_LENGTH_AHEAD) + sc(stepAway), onNut)
    const gunLocal = new THREE.Vector3(0, w.base.y + lift, reach)
    g.gun.position.copy(g.crew.fig.localToWorld(gunLocal))
    g.gun.rotation.y = g.crew.fig.rotation.y
    g.gun.updateMatrixWorld(true)
    placeLimb(g.arms[0], shoulderOf(g.crew, 0.045), g.gun.localToWorld(new THREE.Vector3(sc(0.012), sc(0.018), sc(-0.02))))
    placeLimb(g.arms[1], shoulderOf(g.crew, -0.045), g.gun.localToWorld(new THREE.Vector3(sc(-0.012), sc(0.018), sc(0.012))))
  }

  // jacks and their men
  const noseJackZ = noseZ - sc(0.045) + z
  const tailJackZ = tailZ + sc(0.06) + z
  // at release the jack men pull their jacks out of the car's path
  const clear = smooth(seg(a, 1.38, 1.5)) * sc(0.5)
  for (const [jack, jz, side] of [[jackFront, noseJackZ, 1], [jackRear, tailJackZ, -1]]) {
    const top = sc(0.016) + lift
    jack.position.set(side * clear, 0, jz)
    jack.userData.rod.scale.set(1, top, 1)
    jack.userData.rod.position.y = top / 2
    jack.userData.head.position.y = top + sc(0.005)
  }
  const jackLean = lerp(0.1, 0.5, smooth(seg(a, 0.5, 0.6)) * (1 - smooth(seg(a, 1.3, 1.36))))
  jackManFront.fig.position.set(clear, 0, noseZ + z + sc(0.2))
  jackManFront.fig.rotation.y = Math.PI
  poseCrew(jackManFront, jackLean)
  jackManRear.fig.position.set(-clear, 0, tailZ + z - sc(0.2))
  jackManRear.fig.rotation.y = 0
  poseCrew(jackManRear, jackLean)
  const pump = Math.sin(a * 38) * 0.012 * (seg(a, 0.52, 0.55) * (1 - seg(a, 0.72, 0.75)) + seg(a, 1.3, 1.33) * (1 - seg(a, 1.42, 1.45)))
  for (const [man, dir, jz] of [[jackManFront, 1, noseJackZ], [jackManRear, -1, tailJackZ]]) {
    man.fig.updateMatrixWorld(true)
    const grip = man.fig.localToWorld(new THREE.Vector3(0, sc(0.12 + pump), sc(0.08)))
    const jackTop = new THREE.Vector3(dir * clear, sc(0.03) + lift * 0.6, jz + dir * sc(0.14))
    placeLimb(handle[dir > 0 ? 0 : 1], grip, jackTop)
  }
  // the mechanics' arms on the jack handle
  for (const man of [jackManFront, jackManRear]) {
    const hand = man.fig.localToWorld(new THREE.Vector3(0, sc(0.12), sc(0.08)))
    for (const [i, sx] of [[0, 0.045], [1, -0.045]]) {
      placeLimb(man.arms[i], shoulderOf(man, sx), hand.clone().add(new THREE.Vector3(sc(sx * 0.3), 0, 0)))
    }
  }

  // lollipop man at the nose of the box: STOP (red), turns GO (green) at release
  const lolliZ = noseZ + sc(0.34)
  const go = smooth(seg(a, 1.4, 1.46))
  const lolliX = sc(0.16) + sc(0.55) * smooth(seg(a, 1.44, 1.56)) // steps aside once the board is green
  lolliMan.fig.position.set(lolliX, 0, lolliZ)
  lolliMan.fig.rotation.y = Math.PI
  poseCrew(lolliMan, 0.05)
  lollipop.position.set(lolliX - sc(0.07), 0, lolliZ - sc(0.02))
  lollipop.rotation.y = Math.PI * go // flips the disc
  lolliDisc.material.color.setHex(go > 0.5 ? 0x1fc46a : RED)
  lolliDisc.material.emissive.setHex(go > 0.5 ? 0x1fc46a : RED)
  lolliMan.fig.updateMatrixWorld(true)
  const lh = lollipop.localToWorld(new THREE.Vector3(0, sc(0.2), 0))
  for (const [i, sx] of [[0, 0.045], [1, -0.045]]) {
    placeLimb(lolliMan.arms[i], shoulderOf(lolliMan, sx), lh.clone())
  }
}

function updateSparks(a) {
  const pos = sparkGeo.attributes.position.array
  const col = sparkGeo.attributes.color.array
  let n = 0
  for (const [gi, g] of gunners.entries()) {
    const tip = g.gun.localToWorld(new THREE.Vector3(0, 0, sc(0.085)))
    const outward = new THREE.Vector3(g.wheel.side, 0, 0)
    for (let k = 0; k < SPARKS_PER_GUN; k++, n++) {
      const win = GUN_WINDOWS[k % 2]
      const seed = gi * 1000 + k
      const life = 0.07 + rnd(seed) * 0.08
      const birth = win[0] + 0.02 + rnd(seed + 7.3) * (win[1] - win[0] - 0.05)
      const tau = a - birth
      if (tau < 0 || tau > life) {
        pos[n * 3] = pos[n * 3 + 1] = pos[n * 3 + 2] = -100
        continue
      }
      const sp = sc(0.5 + rnd(seed + 2.1) * 1.1)
      const vx = outward.x * sp * (0.4 + rnd(seed + 3.3)) + (rnd(seed + 4.4) - 0.5) * sp * 0.6
      const vy = sp * (0.3 + rnd(seed + 5.5) * 0.9)
      const vz = (rnd(seed + 6.6) - 0.5) * sp * 0.9
      tmpV.set(tip.x + vx * tau, tip.y + vy * tau - 0.5 * sc(3.2) * tau * tau, tip.z + vz * tau)
      pos[n * 3] = tmpV.x; pos[n * 3 + 1] = Math.max(0.002, tmpV.y); pos[n * 3 + 2] = tmpV.z
      const fade = 1 - tau / life
      col[n * 3] = 1 * fade; col[n * 3 + 1] = (0.62 + 0.3 * rnd(seed)) * fade; col[n * 3 + 2] = 0.2 * fade
    }
  }
  sparkGeo.attributes.position.needsUpdate = true
  sparkGeo.attributes.color.needsUpdate = true
}

function updateSmoke(a) {
  // puffs born at the rear tyres while the car revs against the brakes and as it goes; they stay where they were born
  const rears = wheels.filter((w) => !w.front)
  for (const [i, s] of smokes.entries()) {
    const birth = 1.32 + i * 0.032
    const tau = a - birth
    const life = 1.1 + rnd(i * 1.3) * 0.4
    if (tau < 0 || tau > life) { s.visible = false; continue }
    const w = rears[i % 2]
    const born = carZ(birth)
    const grow = easeOut(clamp01(tau / 0.5))
    s.visible = true
    s.position.set(
      w.base.x + (rnd(i * 3.3) - 0.5) * sc(0.05) + w.side * sc(0.05) * tau,
      sc(0.03) + sc(0.05) * tau + rnd(i) * sc(0.02),
      w.base.z + born - sc(0.04) - sc(0.08) * tau,
    )
    s.scale.setScalar(sc(0.07 + 0.2 * grow))
    s.material.opacity = 0.55 * Math.sin(Math.PI * clamp01(tau / life)) ** 0.7
  }
  warm.intensity = 3 * smooth(seg(a, 1.4, 1.5)) * (1 - smooth(seg(a, 1.9, 2.3)))
  warm.position.z = carZ(Math.min(a, 1.6)) - sc(0.45)
}

// The last shot replays the tyre change (state time REPLAY_FROM..+REPLAY_SPAN) in slow motion.
const REPLAY_START = 1.95
const REPLAY_FROM = 0.95
const REPLAY_SPAN = 0.35
const timeEl = document.getElementById('time')
const replayEl = document.getElementById('replay')
const swooshEl = document.getElementById('swoosh')
const flashEl = document.getElementById('flash')
const CUT_TIMES = SHOTS.slice(1).map((s) => s.from)
function updateHud(a) {
  const v = STOP_TIME * seg(a, 0.6, 1.42)
  timeEl.textContent = `${v.toFixed(2)}s`
  timeEl.classList.toggle('locked', a >= 1.42)
  // a short bright flash on each cut, as in a broadcast replay
  const cutDistance = Math.min(...CUT_TIMES.map((c) => Math.abs(a - c)))
  flashEl.style.opacity = String(Math.max(0, 1 - cutDistance / 0.04) * 0.22)
  // replay swoosh across the frame, then the REPLAY tag
  const sw = seg(a, REPLAY_START - 0.1, REPLAY_START + 0.1)
  swooshEl.style.transform = `translateX(${(-120 + 240 * sw).toFixed(1)}%)`
  replayEl.style.opacity = String(smooth(seg(a, REPLAY_START + 0.08, REPLAY_START + 0.2)))
}

window.setTime = async (t) => {
  const a = animTime(t)
  const s = a >= REPLAY_START ? REPLAY_FROM + REPLAY_SPAN * seg(a, REPLAY_START, A_END) : a // state time of the scene
  const z = carZ(s)
  const lift = carLift(s)
  model.position.set(-centre.x, -rawBox.min.y + lift, -centre.z + z)
  placeWheels(s, z, lift)
  placeCrew(s, z, lift)
  updateSparks(s)
  updateSmoke(s)
  aimCamera(a)
  updateHud(a)
  key.target.position.set(0, 0, z * 0.2)
  scene.add(key.target)
  renderer.render(scene, camera)
  return a
}
window.duration = DURATION
window.ready = true
