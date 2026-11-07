/**
 * Turns the supplied Mercedes W11 and Red Bull RB16B GLBs into web-ready models for the race-start intro.
 *
 * Both end up with the same shape, which the intro scene relies on: the car faces +Z, the four wheels are nodes named
 * `wheel-<f|r>-<xp|xn>` whose origin is the axle (rotating one about X spins it in place), parts nobody can see from
 * outside (steering wheel, dashboard displays, seat belts) are dropped, the materials are opaque except the glass, and the
 * geometry is simplified, the textures re-encoded to WebP and the buffers meshopt-compressed.
 *
 * - W11: one mesh with the wheels baked into it, so the wheels are split out by connected component (as the RB22 pipeline does).
 * - RB16B: a deep node tree whose wheels already are separate groups; their parts are baked into world space and regrouped.
 *
 * Usage: node scripts/optimize-battle-cars.mjs <w11|rb16b> --source <glb> [--tris 90000]
 *        Output: public/models/w11.glb or public/models/rb16b.glb.
 */
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, flatten, meshopt, prune, simplifyPrimitive, textureCompress, transformPrimitive, weld } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'
import { statSync } from 'node:fs'
import { listComponents } from './car-model-parts.mjs'

const [car, ...rest] = process.argv.slice(2)
const arg = (name, fallback) => (rest.includes(`--${name}`) ? rest[rest.indexOf(`--${name}`) + 1] : fallback)
if (!['w11', 'rb16b'].includes(car)) throw new Error('first argument must be w11 or rb16b')
const SOURCE = arg('source')
if (!SOURCE) throw new Error('pass --source <glb>')
const TRIANGLE_BUDGET = Number(arg('tris', 90000))
const WEB_OUT = `public/models/${car}.glb`

const SIMPLIFY_MIN_TRIANGLES = 1500
const ATLAS_TEXTURES = /mercedes_paint_d|mercedes_decal_da|EXT_Decals|Car_wing|mercedes_detail_d|generic_main_d|rb_decal|redbull_paint_d|redbull_detail_d|Halo_Stripes/
const ATLAS_SIZE = 2048
const OTHER_SIZE = 1024
const KEEP_TRANSLUCENT = /glass|clearled|visor/i

await MeshoptEncoder.ready
await MeshoptSimplifier.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })

const fileMb = (path) => (statSync(path).size / 1048576).toFixed(2)
const primitiveTriangles = (p) => (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3
const countTriangles = (doc) => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + primitiveTriangles(p), 0)
const wheelName = (axle) => `wheel-${axle[2] > 0 ? 'f' : 'r'}-${axle[0] > 0 ? 'xp' : 'xn'}`

/** Copies the listed triangles into a new primitive, compacting the vertices and recentring on `origin`. */
function extractPrimitive(doc, prim, triangles, origin) {
  const idx = prim.getIndices()
  const remap = new Map()
  const order = []
  const newIndices = []
  for (const t of triangles) {
    for (let k = 0; k < 3; k++) {
      const v = idx ? idx.getScalar(t * 3 + k) : t * 3 + k
      let nv = remap.get(v)
      if (nv === undefined) {
        nv = order.length
        remap.set(v, nv)
        order.push(v)
      }
      newIndices.push(nv)
    }
  }
  const buffer = doc.getRoot().listBuffers()[0]
  const out = doc.createPrimitive().setMaterial(prim.getMaterial())
  for (const semantic of prim.listSemantics()) {
    const src = prim.getAttribute(semantic)
    const dst = doc
      .createAccessor()
      .setType(src.getType())
      .setBuffer(buffer)
      .setArray(new (src.getArray().constructor)(order.length * src.getElementSize()))
      .setNormalized(src.getNormalized())
    const el = new Array(src.getElementSize())
    order.forEach((v, i) => {
      src.getElement(v, el)
      if (semantic === 'POSITION') for (let a = 0; a < 3; a++) el[a] -= origin[a]
      dst.setElement(i, el)
    })
    out.setAttribute(semantic, dst)
  }
  const indexArray = order.length > 65535 ? new Uint32Array(newIndices) : new Uint16Array(newIndices)
  out.setIndices(doc.createAccessor().setType('SCALAR').setBuffer(buffer).setArray(indexArray))
  return out
}

// --- W11: wheels are part of the one body mesh ---------------------------------------------------

const W11_WHEEL_MATERIALS = new Set(['Tyre', 'mercedes_wheel_hub', 'discs', 'EXT_Disc'])
// Pre-baked motion-blur rims for the game's fast spin; the intro draws its own blur, so they would only double the wheel.
const W11_DROPPED_MATERIALS = new Set([
  'RIM_BLUR', 'mercedes_wheel_hub_BLUR', 'mercedes_steeringwheel', 'W11_DISPLAY', 'gp21_LCD', 'SW_ALPHA', 'Steer_Logo',
  'vehicle_revs_type2', 'Material.001', 'kers_brown', 'kers_green', 'kers_red', 'TAG_DRS_ON', 'mercedes_carbon4',
])

function splitW11Wheels(doc) {
  const carNode = doc.getRoot().listNodes()[0]
  const body = carNode.getMesh()
  const prims = body.listPrimitives()
  for (const prim of prims) if (W11_DROPPED_MATERIALS.has(prim.getMaterial()?.getName())) body.removePrimitive(prim)

  const wheelPrims = body.listPrimitives().filter((p) => W11_WHEEL_MATERIALS.has(p.getMaterial()?.getName()))
  // mesh space: x across the car, y along it (front positive), z up (the car node turns the mesh upright)
  const quadrant = (c) => `${c.center[1] > 0 ? 'f' : 'r'}-${c.center[0] > 0 ? 'xp' : 'xn'}`
  const centres = new Map()
  for (const prim of wheelPrims) {
    if (prim.getMaterial().getName() !== 'Tyre') continue
    for (const c of listComponents(prim)) centres.set(quadrant(c), c.center)
  }
  if (centres.size !== 4) throw new Error(`expected 4 tyres, found ${centres.size}`)

  const perWheel = new Map([...centres.keys()].map((k) => [k, []]))
  for (const prim of wheelPrims) {
    const groups = new Map([...centres.keys()].map((k) => [k, []]))
    for (const c of listComponents(prim)) groups.get(quadrant(c)).push(...c.triangles)
    for (const [key, triangles] of groups) if (triangles.length) perWheel.get(key).push(extractPrimitive(doc, prim, triangles, centres.get(key)))
  }
  for (const prim of wheelPrims) body.removePrimitive(prim)
  for (const [key, list] of perWheel) {
    const mesh = doc.createMesh(`wheel-${key}`)
    list.forEach((p) => mesh.addPrimitive(p))
    carNode.addChild(doc.createNode(`wheel-${key}`).setMesh(mesh).setTranslation(centres.get(key)))
  }
  body.setName('w11-body')
}

// --- RB16B: wheels are already separate groups ---------------------------------------------------

const RB16B_DROPPED_NODES = /^(STEER_HR|CINTURE_|DISPLAY_|CURRENT_LAP|steering_wheel|sw_decals|LCD_|LED_)/
const RB16B_WHEEL_GROUPS = /^TYRE_(RF|LF|RR|LR)$/

function regroupRb16bWheels(doc) {
  const root = doc.getRoot()
  const scene = root.listScenes()[0]
  for (const node of root.listNodes()) if (RB16B_DROPPED_NODES.test(node.getName())) node.dispose()

  const groups = root.listNodes().filter((n) => RB16B_WHEEL_GROUPS.test(n.getName()))
  if (groups.length !== 4) throw new Error(`expected 4 wheel groups, found ${groups.length}`)
  for (const group of groups) {
    const axle = group.getWorldTranslation()
    const name = wheelName(axle)
    const mesh = doc.createMesh(name)
    const meshNodes = []
    const collect = (n) => {
      if (n.getMesh()) meshNodes.push(n)
      n.listChildren().forEach(collect)
    }
    collect(group)
    for (const n of meshNodes) {
      const matrix = n.getWorldMatrix()
      matrix[12] -= axle[0]
      matrix[13] -= axle[1]
      matrix[14] -= axle[2]
      for (const prim of n.getMesh().listPrimitives()) {
        transformPrimitive(prim, matrix)
        mesh.addPrimitive(prim)
      }
    }
    // the group (and the wheel's own parent) go; the wheel is one node at the axle
    let top = group
    while (top.getParentNode()) top = top.getParentNode()
    group.getParentNode()?.removeChild(group)
    group.dispose()
    scene.addChild(doc.createNode(name).setMesh(mesh).setTranslation(axle))
    void top
  }
}

function makeOpaque(doc) {
  for (const material of doc.getRoot().listMaterials()) if (!KEEP_TRANSLUCENT.test(material.getName())) material.setAlphaMode('OPAQUE')
}

/**
 * Atlases are stored with an alpha channel the opaque materials never read, and WebP would drop the colour under
 * "transparent" pixels, so alpha is removed first when no material using the texture reads it.
 */
async function dropUnusedAlpha(doc) {
  for (const texture of doc.getRoot().listTextures()) {
    const users = texture.listParents().filter((p) => p.propertyType === 'Material')
    if (!users.length || users.some((m) => m.getAlphaMode() !== 'OPAQUE')) continue
    const image = Buffer.from(texture.getImage())
    if (!(await sharp(image).metadata()).hasAlpha) continue
    texture.setImage(new Uint8Array(await sharp(image).removeAlpha().png().toBuffer()))
  }
}

// --- run ------------------------------------------------------------------------------------------

const doc = await io.read(SOURCE)
const before = { mb: fileMb(SOURCE), triangles: countTriangles(doc), nodes: doc.getRoot().listNodes().length }
if (car === 'w11') splitW11Wheels(doc)
else regroupRb16bWheels(doc)
makeOpaque(doc)
await doc.transform(prune())
if (car === 'rb16b') await doc.transform(flatten())
await doc.transform(dedup(), weld())

const isWheelMesh = (prim) => doc.getRoot().listNodes().some((n) => n.getMesh()?.listPrimitives().includes(prim) && n.getName().startsWith('wheel-'))
const allPrimitives = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())
const large = allPrimitives.filter((p) => primitiveTriangles(p) > SIMPLIFY_MIN_TRIANGLES && !isWheelMesh(p))
const largeTriangles = large.reduce((s, p) => s + primitiveTriangles(p), 0)
const keptTriangles = allPrimitives.reduce((s, p) => s + primitiveTriangles(p), 0) - largeTriangles
const ratio = Math.min(1, Math.max(0.05, (TRIANGLE_BUDGET - keptTriangles) / largeTriangles))
for (const prim of large) simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio, error: 0.01, lockBorder: true })
console.log(`simplified ${large.length} of ${allPrimitives.length} primitives at ratio ${ratio.toFixed(3)}`)
await doc.transform(prune())

await dropUnusedAlpha(doc)
// Embedded images have no URI, and textureCompress matches its pattern against the URI.
for (const texture of doc.getRoot().listTextures()) if (!texture.getURI()) texture.setURI(texture.getName() || 'texture')
await doc.transform(
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [OTHER_SIZE, OTHER_SIZE], pattern: new RegExp(`^(?!.*(${ATLAS_TEXTURES.source})).*$`), quality: 82 }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [ATLAS_SIZE, ATLAS_SIZE], pattern: ATLAS_TEXTURES, quality: 86 }),
)
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
await io.write(WEB_OUT, doc)

const after = { mb: fileMb(WEB_OUT), triangles: countTriangles(doc), nodes: doc.getRoot().listNodes().length, materials: doc.getRoot().listMaterials().length }
console.table({ before, after })
console.log('wheel nodes:', doc.getRoot().listNodes().filter((n) => n.getName().startsWith('wheel-')).map((n) => `${n.getName()} @ ${n.getTranslation().map((v) => +v.toFixed(2))}`))
