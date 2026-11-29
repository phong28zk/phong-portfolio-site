import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  CanvasTexture,
  ClampToEdgeWrapping,
  Color,
  CylinderGeometry,
  NearestFilter,
  DoubleSide,
  FogExp2,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  Scene,
} from 'three'
import type { BufferGeometry, Material, Texture } from 'three'
import { FINISH_Z } from './battle-shot-director'

/**
 * The back straight at Yas Marina after dark, as much of it as the shot ever sees: dark glossy tarmac, LED-lit barriers,
 * floodlight masts that run off to a vanishing point, a grandstand full of phone lights, a skyline, a dusk sky. All of it is
 * drawn here from canvases and primitives; nothing is downloaded. Lights are brighter than white on purpose, the post
 * chain turns them into bloom.
 */

export const TRACK_START = -520
export const TRACK_END = 1000
const LENGTH = TRACK_END - TRACK_START
const MIDDLE = (TRACK_START + TRACK_END) / 2
const HALF_WIDTH = 7
const BARRIER_X = 12.5

function paint(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void, srgb = true): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (ctx) draw(ctx)
  const texture = new CanvasTexture(canvas)
  if (srgb) texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  return texture
}

const noise = (ctx: CanvasRenderingContext2D, w: number, h: number, count: number, lo: number, hi: number, alpha: number) => {
  for (let i = 0; i < count; i++) {
    const v = lo + Math.floor(Math.random() * (hi - lo))
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},${alpha * (0.4 + Math.random() * 0.6)})`
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2)
  }
}

/** Dark worn tarmac across the road (u); v repeats every 8 m along it. White edge lines, patched strips, a rubbered line. */
function asphaltMaps(): { color: CanvasTexture; roughness: CanvasTexture } {
  const w = 256
  const h = 512
  const patches = Array.from({ length: 5 }, () => ({ x: Math.random() * 180, y: Math.random() * h, w: 30 + Math.random() * 70, h: 12 + Math.random() * 60, v: Math.random() * 0.5 }))
  const color = paint(w, h, (ctx) => {
    ctx.fillStyle = '#15181f'
    ctx.fillRect(0, 0, w, h)
    noise(ctx, w, h, 9000, 14, 44, 0.45)
    for (const p of patches) {
      ctx.fillStyle = `rgba(6,8,12,${0.3 + p.v})`
      ctx.fillRect(p.x, p.y, p.w, p.h)
    }
    for (const x of [w * 0.3, w * 0.7]) {
      const lane = ctx.createLinearGradient(x - 34, 0, x + 34, 0)
      lane.addColorStop(0, 'rgba(0,0,0,0)')
      lane.addColorStop(0.5, 'rgba(0,0,0,0.5)')
      lane.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = lane
      ctx.fillRect(x - 34, 0, 68, h)
    }
    ctx.fillStyle = 'rgba(230,234,244,0.85)'
    ctx.fillRect(3, 0, 5, h)
    ctx.fillRect(w - 8, 0, 5, h)
    ctx.fillStyle = 'rgba(0,0,0,0.5)'
    ctx.fillRect(0, 0, w, 2)
  })
  // Rubbered lanes and fresh patches are glossier than the grey tarmac around them (roughness is read from green).
  const roughness = paint(
    w,
    h,
    (ctx) => {
      ctx.fillStyle = 'rgb(150,150,150)'
      ctx.fillRect(0, 0, w, h)
      noise(ctx, w, h, 7000, 90, 190, 0.7)
      for (const x of [w * 0.3, w * 0.7]) {
        const lane = ctx.createLinearGradient(x - 40, 0, x + 40, 0)
        lane.addColorStop(0, 'rgba(60,60,60,0)')
        lane.addColorStop(0.5, 'rgba(60,60,60,0.85)')
        lane.addColorStop(1, 'rgba(60,60,60,0)')
        ctx.fillStyle = lane
        ctx.fillRect(x - 40, 0, 80, h)
      }
      for (const p of patches) {
        ctx.fillStyle = 'rgba(70,70,70,0.7)'
        ctx.fillRect(p.x, p.y, p.w, p.h)
      }
    },
    false,
  )
  return { color, roughness }
}

/** Advertising boards on the barrier: dark with bright lit panels, repeating every 48 m. */
function boardTexture(): CanvasTexture {
  return paint(1024, 64, (ctx) => {
    ctx.fillStyle = '#0a0d16'
    ctx.fillRect(0, 0, 1024, 64)
    const panels = ['#2a62ff', '#f4f6fb', '#e8202a', '#f4f6fb', '#00c2d4', '#f4f6fb']
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = panels[i % panels.length]
      ctx.fillRect(i * 128 + 8, 10, 112, 44)
      ctx.fillStyle = 'rgba(0,0,0,0.78)'
      ctx.fillRect(i * 128 + 20, 22, 70, 8)
      ctx.fillRect(i * 128 + 20, 36, 44, 6)
    }
  })
}

/** A stand full of people with their phones out: thousands of tiny lights on a dark face. */
function crowdTexture(): CanvasTexture {
  return paint(512, 256, (ctx) => {
    ctx.fillStyle = '#05070c'
    ctx.fillRect(0, 0, 512, 256)
    for (let i = 0; i < 2600; i++) {
      const warm = Math.random() < 0.4
      ctx.fillStyle = warm ? `rgba(255,${190 + Math.floor(Math.random() * 50)},120,${0.4 + Math.random() * 0.6})` : `rgba(${170 + Math.floor(Math.random() * 80)},225,255,${0.4 + Math.random() * 0.6})`
      ctx.fillRect(Math.random() * 512, Math.random() * 256, 1.5, 1.5)
    }
  })
}

/** Towers and a marina skyline in silhouette, windows lit. */
function skylineTexture(): CanvasTexture {
  return paint(1024, 256, (ctx) => {
    ctx.clearRect(0, 0, 1024, 256)
    let x = 0
    while (x < 1024) {
      const w = 26 + Math.random() * 70
      const h = 40 + Math.random() * 170 * (Math.random() < 0.18 ? 1.3 : 0.6)
      ctx.fillStyle = '#060912'
      ctx.fillRect(x, 256 - h, w, h)
      for (let i = 0; i < w * h * 0.012; i++) {
        ctx.fillStyle = Math.random() < 0.7 ? 'rgba(255,214,150,0.85)' : 'rgba(170,225,255,0.85)'
        ctx.fillRect(x + 3 + Math.random() * (w - 6), 256 - h + 4 + Math.random() * (h - 8), 2, 2)
      }
      if (h > 170) {
        ctx.fillStyle = 'rgba(255,40,40,0.95)'
        ctx.fillRect(x + w / 2 - 1, 256 - h - 10, 3, 6)
      }
      x += w + Math.random() * 8
    }
  })
}

function glowTexture(): CanvasTexture {
  const texture = paint(
    128,
    128,
    (ctx) => {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
      g.addColorStop(0, 'rgba(255,255,255,1)')
      g.addColorStop(0.12, 'rgba(255,255,255,0.8)')
      g.addColorStop(0.4, 'rgba(255,255,255,0.14)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 128, 128)
    },
    true,
  )
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping
  return texture
}

/** The painted finish stripe: 12 x 2 chequers, black and white. */
function chequerTexture(): CanvasTexture {
  const texture = paint(240, 40, (ctx) => {
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 12; col++) {
        ctx.fillStyle = (row + col) % 2 ? '#e9ecf2' : '#07080b'
        ctx.fillRect(col * 20, row * 20, 20, 20)
      }
    }
  })
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping
  texture.magFilter = NearestFilter
  return texture
}

/** The board on the finish gantry: white lettering between chequered ends on a dark panel. */
function finishBoardTexture(): CanvasTexture {
  const texture = paint(512, 96, (ctx) => {
    ctx.fillStyle = '#07080c'
    ctx.fillRect(0, 0, 512, 96)
    for (let i = 0; i < 6; i++) {
      for (const x of [0, 512 - 48]) {
        for (let j = 0; j < 2; j++) {
          ctx.fillStyle = (i + j) % 2 ? '#e9ecf2' : '#07080b'
          ctx.fillRect(x + j * 24, i * 16, 24, 16)
        }
      }
    }
    ctx.fillStyle = '#f2f4f8'
    ctx.font = '700 58px "Arial Narrow", Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('FINISH', 256, 52)
  })
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping
  return texture
}

const DUSK_SKY = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`
const DUSK_SKY_FRAGMENT = /* glsl */ `
varying vec3 vDir;
void main() {
  float h = clamp(vDir.y, 0.0, 1.0);
  vec3 top = vec3(0.004, 0.009, 0.026);
  vec3 mid = vec3(0.02, 0.05, 0.13);
  vec3 low = vec3(0.09, 0.06, 0.13);
  vec3 c = mix(low, mid, smoothstep(0.0, 0.22, h));
  c = mix(c, top, smoothstep(0.12, 0.8, h));
  c += vec3(0.5, 0.2, 0.08) * exp(-h * 40.0) * 0.18;
  gl_FragColor = vec4(c, 1.0);
}`

export interface TrackWorld {
  group: Group
  /** Keeps the sky dome centred on the camera. */
  follow(x: number, y: number, z: number): void
  dispose(): void
}

export function buildTrackWorld(scene: Scene, anisotropy: number): TrackWorld {
  const group = new Group()
  scene.add(group)
  scene.fog = new FogExp2(0x0b1626, 0.0036)
  const geometries: BufferGeometry[] = []
  const materials: Material[] = []
  const textures: Texture[] = []
  const track = <T extends Material>(m: T) => (materials.push(m), m)
  const geo = <T extends BufferGeometry>(g: T) => (geometries.push(g), g)
  const tex = <T extends Texture>(t: T) => (t.anisotropy = anisotropy, textures.push(t), t)
  const add = (mesh: Mesh | InstancedMesh | Sprite, x: number, y: number, z: number) => {
    mesh.position.set(x, y, z)
    group.add(mesh)
    return mesh
  }

  // tarmac
  const maps = asphaltMaps()
  maps.color.repeat.set(1, LENGTH / 8)
  maps.roughness.repeat.set(1, LENGTH / 8)
  const road = add(
    new Mesh(
      geo(new PlaneGeometry(HALF_WIDTH * 2, LENGTH)),
      track(new MeshStandardMaterial({ map: tex(maps.color), roughnessMap: tex(maps.roughness), roughness: 1, metalness: 0.15, envMapIntensity: 0.4 })),
    ),
    0,
    0,
    MIDDLE,
  )
  road.rotation.x = -Math.PI / 2
  road.receiveShadow = true

  // the finish: a chequered stripe across the tarmac, a gantry over it with a lit FINISH board, a timing post each side
  const stripe = add(
    new Mesh(
      geo(new PlaneGeometry(HALF_WIDTH * 2, 1)),
      track(new MeshBasicMaterial({ map: tex(chequerTexture()), color: new Color(0.8, 0.8, 0.85), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })),
    ),
    0,
    0.012,
    FINISH_Z,
  )
  stripe.rotation.x = -Math.PI / 2
  const steel = track(new MeshStandardMaterial({ color: 0x14171e, roughness: 0.55, metalness: 0.6 }))
  const lamp = track(new MeshBasicMaterial({ color: new Color(2.2, 2.3, 2.6) }))
  const GANTRY_X = HALF_WIDTH + 1.2
  const BEAM_Y = 5
  for (const side of [-1, 1]) {
    add(new Mesh(geo(new BoxGeometry(0.4, BEAM_Y + 0.3, 0.4)), steel), side * GANTRY_X, (BEAM_Y + 0.3) / 2, FINISH_Z)
    // timing post at the edge of the tarmac, with a light on top
    add(new Mesh(geo(new BoxGeometry(0.16, 1.1, 0.16)), steel), side * (HALF_WIDTH + 0.45), 0.55, FINISH_Z)
    add(new Mesh(geo(new BoxGeometry(0.2, 0.08, 0.2)), lamp), side * (HALF_WIDTH + 0.45), 1.14, FINISH_Z)
  }
  add(new Mesh(geo(new BoxGeometry(GANTRY_X * 2 + 0.4, 0.5, 0.5)), steel), 0, BEAM_Y + 0.3, FINISH_Z)
  add(new Mesh(geo(new BoxGeometry(GANTRY_X * 2 - 0.4, 0.05, 0.08)), lamp), 0, BEAM_Y + 0.02, FINISH_Z)
  const finishBoardMaterial = track(new MeshBasicMaterial({ map: tex(finishBoardTexture()), color: new Color(1.3, 1.3, 1.35), side: DoubleSide }))
  add(new Mesh(geo(new PlaneGeometry(5.4, 1.01)), finishBoardMaterial), 0, BEAM_Y - 0.46, FINISH_Z)

  // run-off either side
  for (const side of [-1, 1]) {
    const ground = add(new Mesh(geo(new PlaneGeometry(260, LENGTH)), track(new MeshStandardMaterial({ color: 0x080c13, roughness: 1 }))), side * (HALF_WIDTH + 130), -0.03, MIDDLE)
    ground.rotation.x = -Math.PI / 2
  }

  // barriers with lit advertising boards and a neon rail along the top
  const boards = tex(boardTexture())
  boards.repeat.set(LENGTH / 48, 1)
  const boardMaterial = track(new MeshBasicMaterial({ map: boards, color: new Color(1.0, 1.0, 1.1) }))
  const rails = [new Color(0.2, 0.6, 1.2), new Color(1.3, 0.4, 0.1)]
  for (const [i, side] of [-1, 1].entries()) {
    const wall = add(new Mesh(geo(new PlaneGeometry(LENGTH, 1.25)), boardMaterial), side * BARRIER_X, 0.62, MIDDLE)
    wall.rotation.y = side * -Math.PI / 2
    const top = add(new Mesh(geo(new BoxGeometry(0.3, 0.12, LENGTH)), track(new MeshBasicMaterial({ color: rails[i] }))), side * BARRIER_X, 1.3, MIDDLE)
    top.castShadow = false
  }

  // grandstand of phone lights on the left, skyline across the water on the right and at both ends
  const crowd = tex(crowdTexture())
  crowd.repeat.set(LENGTH / 40, 1)
  const stand = add(new Mesh(geo(new PlaneGeometry(LENGTH, 26)), track(new MeshBasicMaterial({ map: crowd, color: new Color(1.1, 1.1, 1.1), side: DoubleSide }))), 46, 13, MIDDLE)
  stand.rotation.y = -Math.PI / 2
  const skyline = tex(skylineTexture())
  const skylineMaterial = track(new MeshBasicMaterial({ map: skyline, transparent: true, color: new Color(0.9, 0.9, 1.0), side: DoubleSide }))
  skyline.repeat.set(LENGTH / 330, 1)
  const far = add(new Mesh(geo(new PlaneGeometry(LENGTH, 80)), skylineMaterial), -170, 40, MIDDLE)
  far.rotation.y = Math.PI / 2
  for (const z of [TRACK_START - 40, TRACK_END + 40]) {
    const cap = tex(skylineTexture())
    cap.repeat.set(1.4, 1)
    const capMesh = add(new Mesh(geo(new PlaneGeometry(520, 90)), track(new MeshBasicMaterial({ map: cap, transparent: true, color: new Color(0.9, 0.9, 1.0), side: DoubleSide }))), 0, 45, z)
    capMesh.rotation.y = z < 0 ? 0 : Math.PI
  }

  // floodlight masts: a row down each side, their heads blazing and a pool of light on the tarmac under each
  const spacing = 34
  const mastCount = Math.ceil(LENGTH / spacing)
  const mastGeometry = geo(new CylinderGeometry(0.22, 0.34, 26, 8))
  const masts = new InstancedMesh(mastGeometry, track(new MeshStandardMaterial({ color: 0x0a0c12, roughness: 0.7, metalness: 0.4 })), mastCount * 2)
  const heads = new InstancedMesh(geo(new BoxGeometry(3.6, 0.5, 1.4)), track(new MeshBasicMaterial({ color: new Color(2.6, 2.4, 2.0) })), mastCount * 2)
  const glowMap = tex(glowTexture())
  const pools = new InstancedMesh(
    geo(new PlaneGeometry(34, 34)),
    track(
      new MeshBasicMaterial({ map: glowMap, color: new Color(0.16, 0.15, 0.12), blending: AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    ),
    mastCount * 2,
  )
  const glowMaterial = track(new SpriteMaterial({ map: glowMap, color: new Color(1.0, 0.9, 0.7), blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false }))
  const m = new Matrix4()
  let n = 0
  for (let i = 0; i < mastCount; i++) {
    const z = TRACK_START + i * spacing
    for (const side of [-1, 1]) {
      const x = side * 26
      masts.setMatrixAt(n, m.makeTranslation(x, 13, z))
      heads.setMatrixAt(n, m.makeTranslation(x - side * 0.4, 26.2, z))
      pools.setMatrixAt(n, m.makeRotationX(-Math.PI / 2).setPosition(side * 5.5, 0.035, z))
      const glow = new Sprite(glowMaterial)
      glow.position.set(x - side * 0.4, 26.2, z)
      glow.scale.set(15, 15, 1)
      group.add(glow)
      n++
    }
  }
  for (const mesh of [masts, heads, pools]) {
    mesh.instanceMatrix.needsUpdate = true
    mesh.frustumCulled = false
    group.add(mesh)
  }

  // small blue and amber beacons along both barriers: they stream past in a tracking shot
  const beaconCount = Math.ceil(LENGTH / 9)
  const beaconMaterial = track(new SpriteMaterial({ map: glowMap, color: new Color(0.1, 0.28, 0.5), blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false }))
  const amberMaterial = track(new SpriteMaterial({ map: glowMap, color: new Color(1.0, 0.45, 0.12), blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false }))
  for (let i = 0; i < beaconCount; i++) {
    const z = TRACK_START + i * 9
    const blue = new Sprite(beaconMaterial)
    blue.position.set(-BARRIER_X + 0.4, 0.5, z)
    blue.scale.set(0.7, 0.7, 1)
    const amber = new Sprite(amberMaterial)
    amber.position.set(BARRIER_X - 0.4, 0.5, z + 4.5)
    amber.scale.set(0.7, 0.7, 1)
    group.add(blue, amber)
  }

  // sky: a dusk gradient that always sits around the camera
  const sky = new Mesh(
    geo(new SphereGeometry(1800, 24, 16)),
    track(new ShaderMaterial({ vertexShader: DUSK_SKY, fragmentShader: DUSK_SKY_FRAGMENT, side: BackSide, depthWrite: false, fog: false })),
  )
  sky.renderOrder = -10
  sky.frustumCulled = false
  group.add(sky)

  return {
    group,
    follow(x, y, z) {
      sky.position.set(x, y, z)
    },
    dispose() {
      for (const g of geometries) g.dispose()
      for (const mat of materials) mat.dispose()
      for (const t of textures) t.dispose()
      for (const mesh of [masts, heads, pools]) mesh.dispose()
      scene.fog = null
      scene.remove(group)
    },
  }
}
