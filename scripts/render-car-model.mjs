/**
 * Renders GLB files from several angles in headless Chromium, for visual checks
 * of livery, proportions and wheel nodes.
 *
 * Usage: node scripts/render-car-model.mjs --out <dir> [--spin] <name=file.glb> [...]
 *        --spin rotates every node named "wheel-*" by 0.7 rad about X
 */
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { GL_ARGS, modelUrl, startViewer } from './car-viewer.mjs'

const argv = process.argv.slice(2)
const out = argv[argv.indexOf('--out') + 1]
if (!out) throw new Error('pass --out <dir>')
const spin = argv.includes('--spin')
const models = argv.filter((a) => a.includes('=') && !a.startsWith('--')).map((a) => a.split('='))
if (!models.length) throw new Error('pass name=file.glb')
mkdirSync(out, { recursive: true })

const views = { front34: [0.8, 0.45, 1], side: [1, 0.12, 0], top: [0.001, 1, 0.05], rear34: [-0.8, 0.45, -1] }
const viewer = await startViewer()
// PW_CHANNEL=chrome uses the installed Chrome when Playwright's own Chromium has not been downloaded.
const browser = await chromium.launch({ args: GL_ARGS, ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) })
for (const [name, file] of models) {
  const p = await browser.newPage({ viewport: { width: 640, height: 400 } })
  p.on('pageerror', (e) => console.log(name, 'pageerror', String(e).slice(0, 200)))
  await p.goto(`http://localhost:${viewer.port}/?model=${modelUrl(file)}${spin ? '&spin=1' : ''}`)
  await p.waitForFunction(() => window.ready, null, { timeout: 120000 })
  for (const [view, vec] of Object.entries(views)) {
    await p.evaluate((v) => window.shoot(v), vec)
    await p.screenshot({ path: join(out, `${name}-${view}${spin ? '-spin' : ''}.png`) })
  }
  await p.close()
}
await browser.close()
viewer.close()
console.log('rendered to', out)
