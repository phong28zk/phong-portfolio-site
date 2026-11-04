/**
 * A billowing smoke cloud drawn from overlapping soft blobs, returned as a data URL. A plain radial gradient reads
 * as a glow; the lumpy outline and uneven density are what make it read as tyre smoke. Shared by the pit-stop
 * transition and the race-start intro.
 */
export function makeSmokeCloud(): string {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  for (let i = 0; i < 34; i++) {
    const angle = Math.random() * Math.PI * 2
    const dist = Math.random() * size * 0.26
    const x = size / 2 + Math.cos(angle) * dist
    const y = size / 2 + Math.sin(angle) * dist
    const radius = size * (0.1 + Math.random() * 0.15)
    const shade = 214 + Math.floor(Math.random() * 38)
    const blob = ctx.createRadialGradient(x, y, 0, x, y, radius)
    blob.addColorStop(0, `rgba(${shade},${shade + 2},${shade + 8},${0.1 + Math.random() * 0.3})`)
    blob.addColorStop(1, `rgba(${shade},${shade + 2},${shade + 8},0)`)
    ctx.fillStyle = blob
    ctx.fillRect(0, 0, size, size)
  }
  // fade the whole cloud out toward its edge so it never shows a hard border
  ctx.globalCompositeOperation = 'destination-in'
  const fade = ctx.createRadialGradient(size / 2, size / 2, size * 0.18, size / 2, size / 2, size / 2)
  fade.addColorStop(0, 'rgba(0,0,0,1)')
  fade.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, size, size)
  return canvas.toDataURL('image/png')
}
