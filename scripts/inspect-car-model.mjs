/**
 * Prints the structure of a GLB: nodes, per-material triangle counts, textures
 * and the bounding box of each connected component of the wheel materials.
 *
 * Usage: node scripts/inspect-car-model.mjs <file.glb>
 */
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'

const file = process.argv[2]
if (!file) throw new Error('pass a .glb path')
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(file)
const root = doc.getRoot()

console.log('nodes', root.listNodes().map((n) => n.getName()))
console.log('animations', root.listAnimations().length)
const rows = []
for (const mesh of root.listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    const idx = prim.getIndices()
    const pos = prim.getAttribute('POSITION')
    const tris = (idx ? idx.getCount() : pos.getCount()) / 3
    const mat = prim.getMaterial()
    const tex = mat?.getBaseColorTexture()
    rows.push({
      mesh: mesh.getName(),
      material: mat?.getName() ?? '(none)',
      tris,
      verts: pos.getCount(),
      baseColor: tex ? `${tex.getURI() || tex.getName()} ${tex.getSize()?.join('x')}` : '-',
      alpha: mat?.getAlphaMode(),
    })
  }
}
console.table(rows)
console.log('total tris', rows.reduce((a, r) => a + r.tris, 0))
const textures = root.listTextures().map((t) => ({
  name: t.getName() || t.getURI(),
  mime: t.getMimeType(),
  size: t.getSize()?.join('x'),
  kb: Math.round(t.getImage().byteLength / 1024),
}))
console.table(textures)
