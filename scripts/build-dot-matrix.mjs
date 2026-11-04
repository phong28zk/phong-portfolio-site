/**
 * Builds the dot-matrix (LED grid) RB22 used by the route transition.
 *
 * Renders the full-quality wheel-split model in headless Chromium on a
 * transparent canvas (front three-quarter view, nose to the lower-left, the
 * heading of the previous cut-out), then quantises the render into a grid of
 * rounded-square dots that keep the source colour, on a transparent background.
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
const CELL = Number(opt('--cell', 6))
const preview = opt('--preview', null)
const OUT = 'public/media/dot-matrix/rb22-dot-matrix-alpha.webp'
const W = 1714
const H = 918
const MARGIN = 28
// Dot geometry: a squircle (superellipse n=4) a little smaller than its cell.
const DOT = CELL * 0.84
// Dark paint and tyres vanish on the navy panel, so each dot gets a gamma lift
// (hue kept) and a saturation boost, as LED panels show colour punchier than paint.
const GAMMA = 0.72
const SATURATION = 1.45
const CONTRAST = 1.18 // S-curve strength around mid grey, keeps edges and panel lines readable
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
    await page.goto(`http://localhost:${viewer.port}/?model=${modelUrl(model)}&w=${RENDER.w}&h=${RENDER.h}&transparent=1&dist=1.3&exposure=1.5&key=2.2&hide=${HIDDEN_MATERIALS.join(',')}`)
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

/** Replaces the picture with one dot per cell; colour is averaged with the cell centre weighted, which keeps fine detail. */
function toDots(src) {
  const out = Buffer.alloc(W * H * 4)
  const cols = Math.ceil(W / CELL)
  const rows = Math.ceil(H / CELL)
  const r = DOT / 2
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      let sr = 0, sg = 0, sb = 0, sa = 0, n = 0
      for (let y = cy * CELL; y < Math.min(H, (cy + 1) * CELL); y++) {
        for (let x = cx * CELL; x < Math.min(W, (cx + 1) * CELL); x++) {
          const i = (y * W + x) * 4
          const a = src[i + 3] / 255
          const w = 1 - 0.7 * (Math.max(Math.abs(x - (cx + 0.5) * CELL), Math.abs(y - (cy + 0.5) * CELL)) / (CELL / 2))
          sr += src[i] * a * w; sg += src[i + 1] * a * w; sb += src[i + 2] * a * w; sa += a * w; n += w
        }
      }
      const coverage = sa / n
      if (coverage < 0.3) continue
      // premultiplied average -> straight colour, gamma lift, saturation boost
      const curve = (t) => { const u = t * t * (3 - 2 * t); return t + (u - t) * (CONTRAST - 1) * 2 }
      const gam = (v) => 255 * curve(Math.pow(Math.min(1, v / sa / 255), GAMMA))
      const [gr, gg, gb] = [gam(sr), gam(sg), gam(sb)]
      const lum = 0.2126 * gr + 0.7152 * gg + 0.0722 * gb
      const sat = (v) => Math.max(0, Math.min(255, lum + (v - lum) * SATURATION))
      const R = sat(gr), G = sat(gg), B = sat(gb)
      const ox = cx * CELL + CELL / 2
      const oy = cy * CELL + CELL / 2
      const dotA = Math.min(1, 0.55 + coverage * 0.45)
      for (let y = Math.floor(oy - CELL / 2); y < Math.ceil(oy + CELL / 2); y++) {
        for (let x = Math.floor(ox - CELL / 2); x < Math.ceil(ox + CELL / 2); x++) {
          if (x < 0 || y < 0 || x >= W || y >= H) continue
          const dx = Math.abs(x + 0.5 - ox) / r
          const dy = Math.abs(y + 0.5 - oy) / r
          const d = (dx ** 4 + dy ** 4) ** 0.25 // 1 on the dot edge
          const edge = Math.max(0, Math.min(1, (1 - d) * r + 0.5))
          if (edge <= 0) continue
          const o = (y * W + x) * 4
          out[o] = R; out[o + 1] = G; out[o + 2] = B; out[o + 3] = Math.round(255 * edge * dotA)
        }
      }
    }
  }
  return out
}

const car = await renderCar()
const dots = toDots(await fitToCanvas(car))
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
