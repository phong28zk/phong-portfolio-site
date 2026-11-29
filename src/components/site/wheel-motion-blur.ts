import { Box3, CircleGeometry, DoubleSide, Mesh, MeshBasicMaterial, SRGBColorSpace, Texture } from 'three'
import type { Object3D, Vector3 } from 'three'

/*
 * Motion blur for a fast wheel, shared by the pit-stop RB22 and the intro's two cars. A wheel turning faster than the
 * frame rate can follow strobes (its spokes jump, or seem to run backwards), so the wheel itself is turned no faster than
 * the eye can follow and a disc laid over the rim, fading in with the real speed, shows the rest the way a camera does.
 */

/**
 * Radial smear for the wheel's rim region only (the hub, the spokes and the rim lip): the tyre's own sidewall carries its
 * motion blur, so this fades out where the sidewall starts.
 */
export function createWheelBlurTexture(): Texture {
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

/**
 * Adds a hidden blur disc to `wheel` (whose axle is its local X axis) on the sidewall that faces `viewer` (a world-space
 * point), and returns it. For a wheel on the far side of the car that is the inner face; on the outer face the disc would
 * sit behind the tyre and peek out beside it like a second, loose wheel. Its centre is the axle and its radius the
 * tyre's, so it stays concentric with the tyre. Set its material opacity and visibility from the wheel's speed.
 */
export function addWheelBlurDisc(wheel: Object3D, viewer: Vector3, texture: Texture): Mesh {
  wheel.updateWorldMatrix(true, false)
  const worldBox = new Box3().setFromObject(wheel)
  const low = wheel.worldToLocal(worldBox.min.clone())
  const high = wheel.worldToLocal(worldBox.max.clone())
  const radius = Math.max(Math.abs(high.y - low.y), Math.abs(high.z - low.z)) / 2
  const side = wheel.worldToLocal(viewer.clone()).x < 0 ? -1 : 1
  const faceX = side * (Math.abs(high.x - low.x) / 2 + radius * 0.01)
  const disc = new Mesh(
    new CircleGeometry(radius, 64),
    new MeshBasicMaterial({ map: texture, transparent: true, opacity: 0, depthWrite: false, side: DoubleSide, toneMapped: false }),
  )
  disc.rotation.y = Math.PI / 2
  disc.position.set((high.x + low.x) / 2 + faceX, (high.y + low.y) / 2, (high.z + low.z) / 2)
  disc.visible = false
  disc.renderOrder = 2
  wheel.add(disc)
  return disc
}
