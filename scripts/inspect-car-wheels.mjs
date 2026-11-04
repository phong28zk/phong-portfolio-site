/**
 * Lists connected components of the wheel-related materials with their centres
 * and sizes, to confirm four separable wheels before splitting.
 *
 * Usage: node scripts/inspect-car-wheels.mjs <file.glb> [material,material...]
 */
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { listComponents } from './car-model-parts.mjs'

const [file, list] = process.argv.slice(2)
if (!file) throw new Error('pass a .glb path')
const wanted = (list ?? 'redbull_wheel_hub.007,sidewall.007,discs.007,chrome.006').split(',')
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(file)
const f = (a) => a.map((x) => x.toFixed(2)).join(', ')

const min = [Infinity, Infinity, Infinity]
const max = [-Infinity, -Infinity, -Infinity]
for (const prim of doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) {
  const p = prim.getAttribute('POSITION')
  const lo = p.getMinNormalized([])
  const hi = p.getMaxNormalized([])
  for (let a = 0; a < 3; a++) {
    min[a] = Math.min(min[a], lo[a])
    max[a] = Math.max(max[a], hi[a])
  }
  const name = prim.getMaterial()?.getName()
  if (!wanted.includes(name)) continue
  const comps = listComponents(prim)
  console.log(`${name}: ${comps.length} components`)
  for (const c of comps.slice(0, 8))
    console.log(`  tris ${c.triangles.length}  center [${f(c.center)}]  size [${f(c.max.map((m, a) => m - c.min[a]))}]`)
}
console.log(`car bbox min [${f(min)}] max [${f(max)}]`)
