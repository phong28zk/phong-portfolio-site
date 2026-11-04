/**
 * Shared helpers for the RB22 pipeline: connected components of a primitive
 * (vertices welded by position, so UV seams do not split a part) and a bounding
 * box per component.
 */

const QUANT = 1e4

/** Union-find over vertex ids, joining vertices that share a position. */
function weldedComponents(prim) {
  const pos = prim.getAttribute('POSITION')
  const n = pos.getCount()
  const parent = Int32Array.from({ length: n }, (_, i) => i)
  const find = (a) => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]]
      a = parent[a]
    }
    return a
  }
  const union = (a, b) => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent[ra] = rb
  }

  const byPos = new Map()
  const v = [0, 0, 0]
  for (let i = 0; i < n; i++) {
    pos.getElement(i, v)
    const key = `${Math.round(v[0] * QUANT)},${Math.round(v[1] * QUANT)},${Math.round(v[2] * QUANT)}`
    const first = byPos.get(key)
    if (first === undefined) byPos.set(key, i)
    else union(i, first)
  }

  const idx = prim.getIndices()
  const triCount = idx ? idx.getCount() / 3 : n / 3
  const tri = (t, k) => (idx ? idx.getScalar(t * 3 + k) : t * 3 + k)
  for (let t = 0; t < triCount; t++) {
    union(tri(t, 0), tri(t, 1))
    union(tri(t, 0), tri(t, 2))
  }
  return { find, triCount, tri, pos }
}

/**
 * Returns [{ triangles: number[], min, max, center }] sorted by triangle count
 * (largest first).
 */
export function listComponents(prim) {
  const { find, triCount, tri, pos } = weldedComponents(prim)
  const groups = new Map()
  const v = [0, 0, 0]
  for (let t = 0; t < triCount; t++) {
    const root = find(tri(t, 0))
    let g = groups.get(root)
    if (!g) {
      g = { triangles: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }
      groups.set(root, g)
    }
    g.triangles.push(t)
    for (let k = 0; k < 3; k++) {
      pos.getElement(tri(t, k), v)
      for (let a = 0; a < 3; a++) {
        g.min[a] = Math.min(g.min[a], v[a])
        g.max[a] = Math.max(g.max[a], v[a])
      }
    }
  }
  return [...groups.values()]
    .map((g) => ({ ...g, center: g.min.map((m, a) => (m + g.max[a]) / 2) }))
    .sort((a, b) => b.triangles.length - a.triangles.length)
}
