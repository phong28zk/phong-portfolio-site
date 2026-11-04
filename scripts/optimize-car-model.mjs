/**
 * Turns the supplied RB22 GLB into a web-ready model.
 *
 * 1. Splits the four wheels out of the single mesh into their own nodes, each
 *    centred on its axle (rotating a wheel node spins it in place). The
 *    full-quality result is written to assets-src/ (kept out of git).
 * 2. Drops parts that cannot be seen from outside, welds, simplifies, shrinks
 *    and re-encodes the textures to WebP, and applies meshopt compression.
 *    The result is written to public/models/rb22.glb.
 *
 * Usage: node scripts/optimize-car-model.mjs [--source <glb>] [--tris 120000]
 */
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, meshopt, prune, simplifyPrimitive, textureCompress, weld } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'
import { statSync } from 'node:fs'
import { listComponents } from './car-model-parts.mjs'

const args = process.argv.slice(2)
const arg = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback)
const SOURCE = arg('source', 'assets-src/rb22/rb22-original.glb')
const FULL_OUT = 'assets-src/rb22/rb22-wheels-split-full.glb'
const WEB_OUT = 'public/models/rb22.glb'
const TRIANGLE_BUDGET = Number(arg('tris', 190000))

// Materials whose geometry is entirely wheel (hub, tyre, brake disc).
const WHEEL_MATERIALS = new Set(['redbull_wheel_hub.007', 'sidewall.007', 'discs.007'])
// The floor, its strakes and edge wings: seen large and low in the transition, so they keep every triangle.
const FLOOR_MATERIALS = new Set(['redbull_carbon2.007'])
// Interior parts hidden by the bodywork; dropping them saves geometry and textures.
const INTERIOR_MATERIALS = new Set(['redbull_steeringwheel.004', 'sw_decals.004', 'gp21_LCD.003'])
const SIMPLIFY_MIN_TRIANGLES = 1500
// Main livery atlases keep more resolution; everything else is capped lower.
const ATLAS_TEXTURES = /redbull_paint_d|redbull_decal_da|generic_main2_d|redbull_details_d|redbull_wheel_d|^Normal|^S\./
const ATLAS_SIZE = 2048
const OTHER_SIZE = 1024
// A wheel part further than this (in the wheel plane) from its axle is a red flag.
const WHEEL_RADIUS_LIMIT = 0.45

await MeshoptEncoder.ready
await MeshoptSimplifier.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })

const fileMb = (path) => (statSync(path).size / 1048576).toFixed(2)
const countTriangles = (doc) =>
  doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .reduce((sum, p) => sum + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0)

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

function splitWheels(doc) {
  const root = doc.getRoot()
  const carNode = root.listNodes()[0]
  console.log('car node transform', {
    translation: carNode.getTranslation(),
    rotation: carNode.getRotation(),
    scale: carNode.getScale(),
  })
  const bodyMesh = carNode.getMesh()
  const wheelPrims = bodyMesh.listPrimitives().filter((p) => WHEEL_MATERIALS.has(p.getMaterial()?.getName()))

  // Axle centres: the largest hub component in each (x sign, y sign) quadrant.
  const components = wheelPrims.map((prim) => ({ prim, comps: listComponents(prim) }))
  const quadrant = (c) => `${c.center[0] < 0 ? 'xn' : 'xp'}-${c.center[1] < 0 ? 'yn' : 'yp'}`
  const centres = new Map()
  for (const { prim, comps } of components) {
    if (prim.getMaterial().getName() !== 'redbull_wheel_hub.007') continue
    for (const c of comps) if (!centres.has(quadrant(c))) centres.set(quadrant(c), c.center)
  }
  if (centres.size !== 4) throw new Error(`expected 4 wheel quadrants, found ${centres.size}`)

  const perWheel = new Map([...centres.keys()].map((k) => [k, []]))
  const outliers = []
  for (const { prim, comps } of components) {
    const groups = new Map([...centres.keys()].map((k) => [k, []]))
    for (const c of comps) {
      const key = quadrant(c)
      const axle = centres.get(key)
      const radial = Math.hypot(c.center[1] - axle[1], c.center[2] - axle[2])
      if (radial > WHEEL_RADIUS_LIMIT) outliers.push({ material: prim.getMaterial().getName(), key, radial, tris: c.triangles.length })
      groups.get(key).push(...c.triangles)
    }
    for (const [key, triangles] of groups) {
      if (triangles.length === 0) continue
      perWheel.get(key).push(extractPrimitive(doc, prim, triangles, centres.get(key)))
    }
  }
  if (outliers.length) console.warn('wheel parts far from their axle:', outliers)

  for (const prim of wheelPrims) bodyMesh.removePrimitive(prim)
  for (const [key, prims] of perWheel) {
    const mesh = doc.createMesh(`wheel-${key}`)
    prims.forEach((p) => mesh.addPrimitive(p))
    const node = doc.createNode(`wheel-${key}`).setMesh(mesh).setTranslation(centres.get(key))
    carNode.addChild(node)
  }
  bodyMesh.setName('rb22-body')
  return [...centres.entries()].map(([key, c]) => ({ wheel: key, axle: c.map((v) => +v.toFixed(3)) }))
}

function dropInterior(doc) {
  let removed = 0
  for (const mesh of doc.getRoot().listMeshes())
    for (const prim of mesh.listPrimitives())
      if (INTERIOR_MATERIALS.has(prim.getMaterial()?.getName())) {
        mesh.removePrimitive(prim)
        removed++
      }
  return removed
}

/**
 * The sponsor decal atlas is stored with an alpha channel but used by opaque
 * materials, so its colour under "transparent" pixels is real artwork. WebP
 * would discard that colour, so alpha is dropped first when no material that
 * uses the texture reads it.
 */
async function dropUnusedAlpha(doc) {
  const dropped = []
  for (const texture of doc.getRoot().listTextures()) {
    const users = texture.listParents().filter((p) => p.propertyType === 'Material')
    if (!users.length || users.some((m) => m.getAlphaMode() !== 'OPAQUE')) continue
    const image = Buffer.from(texture.getImage())
    if (!(await sharp(image).metadata()).hasAlpha) continue
    texture.setImage(new Uint8Array(await sharp(image).removeAlpha().png().toBuffer()))
    dropped.push(texture.getName() || texture.getURI())
  }
  console.log('alpha dropped on:', dropped)
}

// --- run ----------------------------------------------------------------------------------------

const doc = await io.read(SOURCE)
const before = { mb: fileMb(SOURCE), triangles: countTriangles(doc), materials: doc.getRoot().listMaterials().length, textures: doc.getRoot().listTextures().length }

console.table(splitWheels(doc))
await io.write(FULL_OUT, doc)
console.log(`wrote ${FULL_OUT} (${fileMb(FULL_OUT)} MB, ${countTriangles(doc)} triangles)`)

console.log('interior primitives dropped:', dropInterior(doc))
await doc.transform(dedup(), weld())
// Small primitives carry decals (race number, logos) whose UVs drift when the
// mesh is simplified, so only large primitives are reduced and they absorb the budget.
const primitiveTriangles = (p) => (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3
const allPrimitives = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())
// The wheels and the floor are never simplified: they sit in the foreground of the transition, and a reduced hub, tyre or floor edge reads as a different car.
const large = allPrimitives.filter((p) => primitiveTriangles(p) > SIMPLIFY_MIN_TRIANGLES && !WHEEL_MATERIALS.has(p.getMaterial()?.getName()) && !FLOOR_MATERIALS.has(p.getMaterial()?.getName()))
const keptTriangles = allPrimitives.reduce((s, p) => s + primitiveTriangles(p), 0) - large.reduce((s, p) => s + primitiveTriangles(p), 0)
const largeTriangles = large.reduce((s, p) => s + primitiveTriangles(p), 0)
const ratio = Math.min(1, Math.max(0.05, (TRIANGLE_BUDGET - keptTriangles) / largeTriangles))
for (const prim of large) simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio, error: 0.01, lockBorder: true })
console.log(`simplified ${large.length} of ${allPrimitives.length} primitives at ratio ${ratio.toFixed(3)}`)
await doc.transform(prune())

await dropUnusedAlpha(doc)
// Embedded images have no URI, and textureCompress matches `pattern` against the URI, so without
// this every texture fell into the "other" bucket and was shrunk to OTHER_SIZE (paint and normal map included).
for (const texture of doc.getRoot().listTextures()) if (!texture.getURI()) texture.setURI(texture.getName() || 'texture')
await doc.transform(
  textureCompress({
    encoder: sharp,
    targetFormat: 'webp',
    resize: [OTHER_SIZE, OTHER_SIZE],
    pattern: new RegExp(`^(?!.*(${ATLAS_TEXTURES.source})).*$`),
    quality: 82,
  }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [ATLAS_SIZE, ATLAS_SIZE], pattern: ATLAS_TEXTURES, quality: 88 }),
)
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
await io.write(WEB_OUT, doc)

const after = { mb: fileMb(WEB_OUT), triangles: countTriangles(doc), materials: doc.getRoot().listMaterials().length, textures: doc.getRoot().listTextures().length }
console.table({ before, after })
console.log(
  'wheel nodes:',
  doc
    .getRoot()
    .listNodes()
    .map((n) => n.getName()),
)
