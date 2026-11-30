import { Box3, Matrix4, Object3D, Quaternion, Vector3 } from 'three'
import type { Material, Mesh, MeshStandardMaterial } from 'three'

/*
 * A wheel that spins about its own axle. The car models' wheel nodes turn about their local X axis, but a tyre is not
 * always modelled on it: the RB16B's tyres carry their camber (about 3.5 degrees at the front, 1.7 at the rear) and the
 * W11's rear ones a little toe, and some hub caps and discs sit a centimetre off centre. Turned about X, all of those
 * swing round and the wheel wobbles. This finds each tyre's real axle from its shape and spins the wheel about that.
 */

const X_AXIS = new Vector3(1, 0, 0)

/** Unit eigenvector of the symmetric 3x3 matrix `m` with the smallest eigenvalue (cyclic Jacobi rotations). */
function smallestEigenvector(m: number[][]): Vector3 {
  const a = m.map((row) => row.slice())
  const v = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ]
  for (let sweep = 0; sweep < 50; sweep++) {
    let p = 0
    let q = 1
    for (const [i, j] of [[0, 2], [1, 2]]) if (Math.abs(a[i][j]) > Math.abs(a[p][q])) [p, q] = [i, j]
    if (Math.abs(a[p][q]) < 1e-14) break
    const theta = 0.5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p])
    const c = Math.cos(theta)
    const s = Math.sin(theta)
    for (let k = 0; k < 3; k++) [a[k][p], a[k][q]] = [c * a[k][p] - s * a[k][q], s * a[k][p] + c * a[k][q]]
    for (let k = 0; k < 3; k++) [a[p][k], a[q][k]] = [c * a[p][k] - s * a[q][k], s * a[p][k] + c * a[q][k]]
    for (let k = 0; k < 3; k++) [v[k][p], v[k][q]] = [c * v[k][p] - s * v[k][q], s * v[k][p] + c * v[k][q]]
  }
  const i = [0, 1, 2].reduce((best, k) => (a[k][k] < a[best][best] ? k : best), 0)
  return new Vector3(v[0][i], v[1][i], v[2][i]).normalize()
}

/** The mesh's vertices in its parent's space. */
function vertices(mesh: Mesh): Vector3[] {
  const position = mesh.geometry.attributes.position
  return Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrix))
}

const across = (box: Box3) => Math.max(box.max.y - box.min.y, box.max.z - box.min.z)

/**
 * Puts the parts of `wheel` on a new spinner that sits on the tyre's real axle (the spinner's local X), and returns the
 * spinner: turn it with `rotation.x`. The tyre's axle is the direction its vertices spread least along (a tyre is a flat
 * ring); its centre is the middle of its bounds measured along and across that axle. Every part (rim, disc, the centre
 * locking nut) is then centred on the axle. The wheel node itself no longer needs to turn.
 *
 * The tyre is also made rubber: the RB16B model ships its tyres as polished metal (metalness 1), which in the night scene
 * turns them into mirrors of the coloured light panels, so they lose the matte black and the white Pirelli band.
 */
export function mountWheelOnTrueAxle(wheel: Object3D): Object3D {
  const parts = wheel.children.filter((child): child is Mesh => (child as Mesh).isMesh)
  const box = new Box3()
  const tyre = parts.reduce((best, part) => {
    part.geometry.computeBoundingBox()
    const size = across(box.copy(part.geometry.boundingBox!).applyMatrix4(part.matrix))
    return size > best.size ? { part, size } : best
  }, { part: parts[0], size: -1 }).part

  // the tyre's axle, pointing the same way as the node's X so the wheels still roll forward
  const points = vertices(tyre)
  const mean = points.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(points.length)
  const covariance = [0, 1, 2].map(() => [0, 0, 0])
  for (const p of points) {
    const d = [p.x - mean.x, p.y - mean.y, p.z - mean.z]
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) covariance[i][j] += d[i] * d[j]
  }
  const axle = smallestEigenvector(covariance)
  if (axle.x < 0) axle.negate()
  const turn = new Quaternion().setFromUnitVectors(X_AXIS, axle)
  const unturn = turn.clone().invert()
  const centre = box.setFromPoints(points.map((p) => p.applyQuaternion(unturn))).getCenter(new Vector3()).applyQuaternion(turn)

  // a fixed mount along the axle, and inside it the spinner that turns: a rotation.x on the tilted mount itself would turn
  // it about its parent's X, not about the axle
  const mount = new Object3D()
  mount.name = `${wheel.name}-axle`
  mount.position.copy(centre)
  mount.quaternion.copy(turn)
  wheel.add(mount)
  mount.updateMatrix()
  const spinner = new Object3D()
  mount.add(spinner)
  const toSpinner = mount.matrix.clone().invert()
  const local = new Matrix4()
  for (const part of parts) {
    local.multiplyMatrices(toSpinner, part.matrix)
    local.decompose(part.position, part.quaternion, part.scale)
    part.updateMatrix()
    spinner.add(part)
  }

  const rubber = (material: Material) => {
    const standard = material as MeshStandardMaterial
    if (!standard.isMeshStandardMaterial || standard.metalness < 0.5) return
    standard.metalness = 0
    standard.roughness = Math.max(standard.roughness, 0.75)
  }
  for (const material of Array.isArray(tyre.material) ? tyre.material : [tyre.material]) rubber(material)

  // in the spinner's space the axle is X: centre every part on it
  for (const part of parts) {
    box.copy(part.geometry.boundingBox!).applyMatrix4(part.matrix)
    part.position.y -= (box.min.y + box.max.y) / 2
    part.position.z -= (box.min.z + box.max.z) / 2
  }
  return spinner
}
