/**
 * Behaviour check for the menu shard icon against a running server.
 *
 * Samples the band group's transform at rest, during hover, after leaving, on
 * keyboard focus and under reduced motion, and saves close-up screenshots.
 *
 * Usage: node scripts/verify-menu-icon.mjs --out <dir> [--base http://localhost:4173]
 */
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const args = process.argv.slice(2)
const arg = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d)
const base = arg('base', 'http://localhost:4173')
const out = arg('out', '')
if (!out) throw new Error('pass --out <dir>')
mkdirSync(out, { recursive: true })

const PERIOD = 7.9 // BAND_WIDTH + GAP in menu-shards-icon.tsx
const bandsX = (page) =>
  page.evaluate(() => {
    const g = document.querySelector('header button[aria-expanded] svg g g g')
    const m = new DOMMatrix(g?.getAttribute('transform') ?? 'translate(0)')
    return Number(m.e.toFixed(3))
  })

async function run(reducedMotion) {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
  })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.addInitScript(() => sessionStorage.setItem('rs-played', '1'))
  await page.goto(`${base}/`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  const btn = page.locator('header button[aria-expanded]')
  const clip = { x: 1200, y: 10, width: 200, height: 50 }
  const tag = reducedMotion ? 'reduced' : 'motion'

  const rest = await bandsX(page)
  await page.screenshot({ path: join(out, `icon-${tag}-rest.png`), clip })

  await btn.hover()
  const samples = []
  for (let i = 0; i < 8; i++) {
    await page.waitForTimeout(500)
    samples.push(await bandsX(page))
  }
  await page.screenshot({ path: join(out, `icon-${tag}-hover.png`), clip })

  await page.mouse.move(300, 400)
  await page.waitForTimeout(1000)
  const afterLeave = await bandsX(page)
  await page.screenshot({ path: join(out, `icon-${tag}-left.png`), clip })

  await page.keyboard.press('Tab')
  let focusedOnButton = false
  for (let i = 0; i < 6 && !focusedOnButton; i++) {
    focusedOnButton = await btn.evaluate((el) => el === document.activeElement)
    if (!focusedOnButton) await page.keyboard.press('Tab')
  }
  await page.waitForTimeout(900)
  const keyboardMid = await bandsX(page)
  await page.keyboard.press('Shift+Tab')
  await page.waitForTimeout(1000)
  const keyboardAfter = await bandsX(page)

  console.log(JSON.stringify({ mode: tag, rest, hoverSamples: samples, afterLeave, focusedOnButton, keyboardMid, keyboardAfter, period: PERIOD, errors }))
  await browser.close()
}

await run(false)
await run(true)
