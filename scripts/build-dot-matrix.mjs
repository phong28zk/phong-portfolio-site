/**
 * Builds the dot-matrix (LED grid) RB22 used by the route transition.
 *
 * Renders the full-quality wheel-split model in headless Chromium on a
 * transparent canvas (front three-quarter view, nose to the lower-left, the
 * heading of the previous cut-out), then overlays an LED grid of rounded-square
 * dots: the shaded 3D render stays visible, the gaps between dots are darkened.
 *
 * Usage: node scripts/build-dot-matrix.mjs [--model <glb>] [--cell 9] [--preview <png>]
 * Output: public/media/dot-matrix/rb22-dot-matrix-alpha.webp
 */
import { chromium } from 'playwright'
import sharp from 'sharp'
import { mkdirSync, statSync } from 'node:fs'
import { dirname } from 'node:path'
import { GL_ARGS, modelUrl, startViewer } from './car-viewer.mjs'

const argv = process.argv.slice(2)
const opt = (name, fallback) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : fallback)
const model = opt('--model', 'assets-src/rb22/rb22-wheels-split-full.glb')
const CELL = Number(opt('--cell', 8))
const preview = opt('--preview', null)
const sourceOut = opt('--source', null) // saves the undotted fitted render, for comparison
const OUT = 'public/media/dot-matrix/rb22-dot-matrix-alpha.webp'
const W = 1714
const H = 918
const MARGIN = 28
// Dot geometry: a squircle (superellipse n=4) a little smaller than its cell.
const DOT = CELL * 0.8
// Brightness left in the gaps between dots (0 = black, 1 = no grid)
// and how much of each pixel's own colour survives against the cell average.
const GAP = 0.18
const DETAIL = 0.7
// Sponsor and number decals are noise at dot size, so they are hidden in the render.
const HIDDEN_MATERIALS = ['redbull_decals.005', 'sw_decals.004', 'redbull_number_3.005']
// Front-right view, flatter than a top-down three-quarter so the car fills the wide
// canvas; the nose still points to the lower-left like the old cut-out.
const VIEW = [1, 0.36, 0.52]
const RENDER = { w: 3600, h: 2000 }

/** Renders the model with a transparent background and returns PNG bytes. */
async function renderCar() {
  const viewer = await startViewer()
  const browser = await chromium.launch({ args: GL_ARGS })
  try {
    const page = await browser.newPage({ viewport: { width: RENDER.w, height: RENDER.h } })
    page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)))
    await page.goto(`http://localhost:${viewer.port}/?model=${modelUrl(model)}&w=${RENDER.w}&h=${RENDER.h}&transparent=1&dist=1.3&exposure=1.5&key=2.2&rim=3&hide=${HIDDEN_MATERIALS.join(',')}`)
    await page.waitForFunction(() => window.ready, null, { timeout: 180000 })
    await page.evaluate((v) => window.shoot(v), VIEW)
    const url = await page.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))
    return Buffer.from(url.split(',')[1], 'base64')
  } finally {
    await browser.close()
    viewer.close()
  }
}

/** Crops to the car, fits into the W x H canvas and returns raw RGBA. */
async function fitToCanvas(png) {
  const trimmed = await sharp(png).trim({ threshold: 1 }).png().toBuffer()
  const fitted = await sharp(trimmed)
    .resize(W - MARGIN * 2, H - MARGIN * 2, { fit: 'inside', kernel: 'lanczos3' })
    .sharpen({ sigma: 1.1, m1: 1.2, m2: 2.4 })
    .png()
    .toBuffer()
  return sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: fitted, gravity: 'centre' }])
    .raw()
    .toBuffer()
}

/**
 * Lays an LED grid over the render. Every cell keeps the shaded render beneath
 * a rounded-square dot; the gaps between dots are darkened (GAP) instead of
 * being cut out, so highlights, reflections and shadows still read as a 3D
 * object while the grid gives the dot-matrix look.
 */
function toLedGrid(src) {
  const out = Buffer.alloc(W * H * 4)
  const r = DOT / 2
  for (let cy = 0; cy * CELL < H; cy++) {
    for (let cx = 0; cx * CELL < W; cx++) {
      const x0 = cx * CELL, y0 = cy * CELL
      const x1 = Math.min(W, x0 + CELL), y1 = Math.min(H, y0 + CELL)
      let sr = 0, sg = 0, sb = 0, sa = 0
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * W + x) * 4
          const a = src[i + 3] / 255
          sr += src[i] * a; sg += src[i + 1] * a; sb += src[i + 2] * a; sa += a
        }
      }
      if (sa < 0.05) continue
      const avg = [sr / sa, sg / sa, sb / sa]
      const ox = x0 + CELL / 2, oy = y0 + CELL / 2
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * W + x) * 4
          if (!src[i + 3]) continue
          const dx = Math.abs(x + 0.5 - ox) / r
          const dy = Math.abs(y + 0.5 - oy) / r
          const d = (dx ** 4 + dy ** 4) ** 0.25 // 1 on the dot edge
          const edge = Math.max(0, Math.min(1, (1 - d) * r + 0.5))
          // pixel colour, pulled a little toward the cell average so each dot reads as one lamp
          // gaps are darkened, not cut out, so whatever is behind the car (the 28) never shows through the body
          const lamp = GAP + (1 - GAP) * edge
          for (let k = 0; k < 3; k++) out[i + k] = (src[i + k] * DETAIL + avg[k] * (1 - DETAIL)) * lamp
          out[i + 3] = src[i + 3]
        }
      }
    }
  }
  return out
}

const car = await renderCar()
const fitted = await fitToCanvas(car)
if (sourceOut) await sharp(fitted, { raw: { width: W, height: H, channels: 4 } }).png().toFile(sourceOut)
const dots = toLedGrid(fitted)
const image = sharp(dots, { raw: { width: W, height: H, channels: 4 } })
mkdirSync(dirname(OUT), { recursive: true })
await image.clone().webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(OUT)
console.log(`wrote ${OUT} ${(statSync(OUT).size / 1024).toFixed(0)} KB (cell ${CELL}px, ${W}x${H})`)
if (preview) {
  await sharp({ create: { width: W, height: H, channels: 4, background: '#040A1E' } })
    .composite([{ input: await image.clone().png().toBuffer() }])
    .png()
    .toFile(preview)
  console.log('preview', preview)
}
