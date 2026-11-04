/**
 * Full-page screenshots of every route at desktop and mobile widths, for visual
 * checks after theme or layout changes. Scrolls each page once so reveal
 * animations have run before the capture.
 *
 * Usage: node scripts/capture-routes.mjs --out <dir> [--base http://localhost:4173]
 */
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const args = process.argv.slice(2)
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : fallback
}
const base = arg('base', 'http://localhost:4173')
const out = arg('out', '')
if (!out) throw new Error('pass --out <dir>')
mkdirSync(out, { recursive: true })

const routes = ['/', '/on-track', '/off-track', '/garage', '/contact']
const sizes = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
]

const browser = await chromium.launch()
for (const size of sizes) {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height } })
  const page = await context.newPage()
  await page.addInitScript(() => sessionStorage.setItem('rs-played', '1'))
  for (const route of routes) {
    await page.goto(base + route, { waitUntil: 'networkidle' })
    await page.waitForTimeout(600)
    for (let i = 0; i < 60; i++) {
      await page.mouse.wheel(0, 200)
      await page.waitForTimeout(30)
    }
    await page.waitForTimeout(1200)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(900)
    const name = route === '/' ? 'home' : route.slice(1)
    await page.screenshot({ path: join(out, `${name}-${size.name}.png`), fullPage: true })
  }
  await context.close()
}
await browser.close()
console.log('captured to', out)
