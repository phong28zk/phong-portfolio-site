// Builds the TNP28 brand assets: outlined SVG logos (D-DIN letters + the No.28 plate) and the raster icons.
// Run: npm run build:brand. Prints the convex hull the route transition uses (paste into route-transition.tsx).
import { readFileSync, writeFileSync } from 'node:fs'
import opentype from 'opentype.js'
import sharp from 'sharp'

const RED = '#DB0A40'
const BLUE = '#2A5AA8'
const SHEAR = Math.tan(Math.PI / 6)
const PAD = 10 // plate margin around the digits (same as race-number-28.tsx)
const GAP = 16 // between the P and the plate
const TRACKING = 5

// Digit geometry comes from the single source of truth in the app.
const src = readFileSync('src/components/site/race-number-28-paths.ts', 'utf8')
const read = (name) => {
  const m = src.match(new RegExp(`${name} = '?([^'\\n]+)'?\\n`))
  if (!m) throw new Error(`race-number-28-paths.ts: ${name} not found`)
  return m[1]
}
const W = Number(read('RACE_NUMBER_28_WIDTH'))
const H = Number(read('RACE_NUMBER_28_HEIGHT'))
const DIGITS = read('RACE_NUMBER_28_PATH_TWO') + read('RACE_NUMBER_28_PATH_EIGHT')
const shift = (d, dx) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${+(Number(x) + dx).toFixed(2)} ${y}`)

// Plate parallelogram around the digits (digit coordinates), leaning like the digits.
const right = W - H * SHEAR
const plateAt = (dx) =>
  [
    [-PAD + (H + PAD) * SHEAR, -PAD],
    [right + PAD + (H + PAD) * SHEAR, -PAD],
    [right + PAD - PAD * SHEAR, H + PAD],
    [-PAD - PAD * SHEAR, H + PAD],
  ].map(([x, y]) => [+(x + dx).toFixed(2), y])
const polyPath = (pts) => `M${pts.map(([x, y]) => `${x} ${y}`).join('L')}Z`

// TNP outlined from D-DIN Bold, cap height scaled to the digit height, shared baseline at y = H.
const font = (() => { const b = readFileSync('public/fonts/D-DIN-Bold.otf'); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) })()
const capH = font.charToGlyph('T').getBoundingBox().y2
const fontSize = (H * font.unitsPerEm) / capH
let penX = 0
const letterPaths = []
const hullPts = []
for (const ch of 'TNP') {
  const glyph = font.charToGlyph(ch)
  const p = font.getPath(ch, penX, H, fontSize)
  letterPaths.push(p.toPathData(2))
  let cur = [0, 0]
  for (const c of p.commands) {
    if (c.type === 'M' || c.type === 'L') {
      cur = [c.x, c.y]
      hullPts.push(cur)
    } else if (c.type === 'Q' || c.type === 'C') {
      for (let t = 0.125; t <= 1.0001; t += 0.125) {
        const u = 1 - t
        hullPts.push(
          c.type === 'Q'
            ? [u * u * cur[0] + 2 * u * t * c.x1 + t * t * c.x, u * u * cur[1] + 2 * u * t * c.y1 + t * t * c.y]
            : [
                u ** 3 * cur[0] + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t ** 3 * c.x,
                u ** 3 * cur[1] + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t ** 3 * c.y,
              ],
        )
      }
      cur = [c.x, c.y]
    }
  }
  penX += glyph.advanceWidth * (fontSize / font.unitsPerEm) + TRACKING
}
const lettersEnd = penX - TRACKING
const tx = lettersEnd + GAP + PAD + PAD * SHEAR
const plate = plateAt(tx)
hullPts.push(...plate)
const totalW = +Math.max(...plate.map(([x]) => x)).toFixed(2)
const totalH = H + PAD * 2
const viewBox = `0 ${-PAD} ${totalW} ${totalH}`
const letters = letterPaths.join('')
const digits = shift(DIGITS, tx)

const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${totalW}" height="${totalH}" role="img" aria-label="TNP28">${body}</svg>\n`
const whiteSvg = svg(
  `<path d="${letters}" fill="#fff"/><path d="${polyPath(plate)}" fill="#fff"/><path d="${digits}" fill="${RED}" fill-rule="evenodd"/>`,
)
// Black mask variant: letters and plate solid, digits knocked out of the plate.
const blackSvg = svg(`<path d="${letters}" fill="#000"/><path d="${polyPath(plate)}${digits}" fill="#000" fill-rule="evenodd"/>`)
writeFileSync('public/media/tnp28-logo.svg', whiteSvg)
writeFileSync('public/media/tnp28-logo-black.svg', blackSvg)

// Convex hull (monotone chain) normalised to the viewBox, for the transition's swallowing banner.
const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
const chain = (pts) => {
  const h = []
  for (const p of pts) {
    while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop()
    h.push(p)
  }
  return h.slice(0, -1)
}
const sorted = [...hullPts].sort((a, b) => a[0] - b[0] || a[1] - b[1])
const hull = [...chain(sorted), ...chain([...sorted].reverse())]
const norm = hull.map(([x, y]) => `[${(x / totalW).toFixed(4)}, ${((y + PAD) / totalH).toFixed(4)}]`)
console.log(`LOGO_ASPECT = ${(totalH / totalW).toFixed(5)} (${totalH} / ${totalW})`)
console.log(`LOGO_HULL = [${norm.join(', ')}]`)

// Raster icons: the 28 on a white tile (favicon, touch icon) and the share card on a blueprint sheet.
const tile = async (size, radius, out) => {
  const gw = size * 0.88
  const gh = (gw * H) / W
  const glyph = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${gw}" height="${gh}"><path d="${DIGITS}" fill="${RED}" fill-rule="evenodd"/></svg>`,
  )
  const bg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="#fff"/></svg>`,
  )
  await sharp(bg)
    .composite([{ input: await sharp(glyph).resize({ width: Math.round(gw) }).png().toBuffer(), left: Math.round((size - gw) / 2), top: Math.round((size - gh) / 2) }])
    .png()
    .toFile(out)
}
await tile(512, 112, 'public/favicon.png')
await tile(180, 0, 'public/apple-touch-icon.png')

const OW = 1200
const OH = 630
const lines = []
for (let x = 0; x <= OW; x += 30) lines.push(`<path d="M${x} 0V${OH}" stroke="#fff" stroke-opacity="${x % 150 === 0 ? 0.2 : 0.07}"/>`)
for (let y = 0; y <= OH; y += 30) lines.push(`<path d="M0 ${y}H${OW}" stroke="#fff" stroke-opacity="${y % 150 === 0 ? 0.2 : 0.07}"/>`)
const logoW = 800
const logoH = Math.round((logoW * totalH) / totalW)
const sheet = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${OW}" height="${OH}"><rect width="${OW}" height="${OH}" fill="${BLUE}"/>${lines.join('')}</svg>`)
const logoPng = await sharp(Buffer.from(whiteSvg), { density: 300 }).resize({ width: logoW }).png().toBuffer()
await sharp(sheet)
  .composite([{ input: logoPng, left: Math.round((OW - logoW) / 2), top: Math.round((OH - logoH) / 2) }])
  .png()
  .toFile('public/og-image.png')
console.log('brand assets written')
