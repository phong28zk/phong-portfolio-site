/** Smooth value noise on a random lattice, tiled so the result has no seams. */
function makeNoiseField(cells: number): (x: number, y: number) => number {
  const lattice = Array.from({ length: cells * cells }, () => Math.random())
  const at = (ix: number, iy: number) => lattice[(((iy % cells) + cells) % cells) * cells + (((ix % cells) + cells) % cells)]
  const fade = (t: number) => t * t * (3 - 2 * t)
  return (x, y) => {
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    const fx = fade(x - ix)
    const fy = fade(y - iy)
    const top = at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx
    const bottom = at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx
    return top * (1 - fy) + bottom * fy
  }
}

/**
 * One wisp of tyre smoke: thin, grey and ragged, with a dense core that tears apart toward the edge. Unlike the round
 * a plain radial gradient it is not a glow: density comes from layered noise, so overlapping puffs read as a churning
 * plume rather than as a bright blob. The result is a data URL.
 */
export function makeTyreSmokePuff(): string {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  const image = ctx.createImageData(size, size)
  const coarse = makeNoiseField(5)
  const fine = makeNoiseField(11)
  const finest = makeNoiseField(23)
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const u = px / size
      const v = py / size
      const dx = u - 0.5
      const dy = v - 0.5
      // slightly squashed ring falloff, wobbled by the noise so the outline is never a clean circle
      const wobble = coarse(u * 5, v * 5) - 0.5
      const dist = Math.hypot(dx, dy * 1.1) * 2 + wobble * 0.5
      const body = 1 - Math.min(Math.max((dist - 0.12) / 0.88, 0), 1)
      const density = coarse(u * 5, v * 5) * 0.5 + fine(u * 11, v * 11) * 0.32 + finest(u * 23, v * 23) * 0.18
      const alpha = Math.min(Math.max((density - 0.28) * 2.6, 0), 1) * Math.sqrt(body)
      // bright, slightly cool white; the densest parts dip toward grey so the plume has volume instead of a flat glow
      const shade = 255 - density * 44
      const i = (py * size + px) * 4
      image.data[i] = shade
      image.data[i + 1] = shade + 1
      image.data[i + 2] = shade + 5
      image.data[i + 3] = alpha * 255
    }
  }
  ctx.putImageData(image, 0, 0)
  return canvas.toDataURL('image/png')
}
