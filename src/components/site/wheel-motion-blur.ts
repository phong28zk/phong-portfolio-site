import { Box3, CircleGeometry, Color, DoubleSide, Mesh, MeshBasicMaterial, SRGBColorSpace, Texture } from 'three'
import type { ColorRepresentation, Object3D, Vector3 } from 'three'

/*
 * Motion blur for a fast wheel, shared by the pit-stop RB22 and the intro's two cars. A wheel turning faster than the
 * frame rate can follow strobes (its spokes jump, or seem to run backwards), so the wheel itself is turned no faster than
 * the eye can follow and a disc laid over the rim, fading in with the real speed, shows the rest the way a camera does.
 */

/** Colour of a silver forged rim (the RB16B's and the RB22's) seen spinning; pass the rim's own for others. */
export const SILVER_RIM = 0xb4bac4

/**
 * Radial smear for the wheel's rim region only (the hub, the spokes and the rim lip), in white so the disc's colour sets
 * the rim's: a spinning rim reads as its own colour, smeared, with the spokes faintly through it. The tyre's own sidewall
 * carries its motion blur, so this fades out where the sidewall starts.
 */
export function createWheelBlurTexture(): Texture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  // the nut and hub stay visible through a thin veil, the spokes blur into a soft band, the rim lip is the brightest ring
  gradient.addColorStop(0, 'rgba(150,150,150,0.15)')
  gradient.addColorStop(0.1, 'rgba(170,170,170,0.2)')
  gradient.addColorStop(0.2, 'rgba(225,225,225,0.55)')
  gradient.addColorStop(0.45, 'rgba(205,205,205,0.6)')
  gradient.addColorStop(0.6, 'rgba(255,255,255,0.7)')
  gradient.addColorStop(0.67, 'rgba(120,120,120,0.75)')
  gradient.addColorStop(0.71, 'rgba(60,60,60,0.5)')
  gradient.addColorStop(0.74, 'rgba(60,60,60,0)')
  gradient.addColorStop(1, 'rgba(60,60,60,0)')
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
 * tyre's, so it stays concentric with the tyre; `rim` is the rim's colour. Set its material opacity and visibility from
 * the wheel's speed.
 */
export function addWheelBlurDisc(wheel: Object3D, viewer: Vector3, texture: Texture, rim: ColorRepresentation = SILVER_RIM): Mesh {
  wheel.updateWorldMatrix(true, false)
  // the tyre alone (the widest part across the axle): the centre nut stands proud of it and must not push the disc out
  const worldBox = new Box3()
  const partBox = new Box3()
  const across = (box: Box3) => Math.max(box.max.y - box.min.y, box.max.z - box.min.z)
  let widest = -1
  for (const part of wheel.children) {
    partBox.setFromObject(part)
    const local = new Box3().setFromPoints([wheel.worldToLocal(partBox.min.clone()), wheel.worldToLocal(partBox.max.clone())])
    if (across(local) > widest) {
      widest = across(local)
      worldBox.copy(partBox)
    }
  }
  const low = wheel.worldToLocal(worldBox.min.clone())
  const high = wheel.worldToLocal(worldBox.max.clone())
  const radius = Math.max(Math.abs(high.y - low.y), Math.abs(high.z - low.z)) / 2
  const side = wheel.worldToLocal(viewer.clone()).x < 0 ? -1 : 1
  const faceX = side * (Math.abs(high.x - low.x) / 2 + radius * 0.01)
  const disc = new Mesh(
    new CircleGeometry(radius, 64),
    new MeshBasicMaterial({ map: texture, color: new Color(rim), transparent: true, opacity: 0, depthWrite: false, side: DoubleSide }),
  )
  disc.rotation.y = Math.PI / 2
  disc.position.set((high.x + low.x) / 2 + faceX, (high.y + low.y) / 2, (high.z + low.z) / 2)
  disc.visible = false
  disc.renderOrder = 2
  wheel.add(disc)
  return disc
}
