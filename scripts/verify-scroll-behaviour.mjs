/**
 * Behaviour check for the scroll fixes on /on-track, against a running server.
 *
 * Confirms: nothing is hidden at load beyond the below-fold reveals, nothing is
 * left hidden after scrolling to the bottom, rows do not flip open while the page
 * scrolls under a parked cursor, real mouse movement still opens a row, and the
 * custom cursor follows the pointer without console errors.
 *
 * Usage: node scripts/verify-scroll-behaviour.mjs [--base http://localhost:4173]
 */
import { chromium } from 'playwright'

const args = process.argv.slice(2)
const base = args[args.indexOf('--base') + 1] || 'http://localhost:4173'

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('pageerror', (e) => errors.push(String(e)))
await page.addInitScript(() => sessionStorage.setItem('rs-played', '1'))
await page.goto(`${base}/on-track`, { waitUntil: 'networkidle' })
await page.waitForTimeout(800)

const hiddenCount = () =>
  page.evaluate(
    () =>
      [...document.querySelectorAll('[data-reveal]')].filter((e) => {
        const s = getComputedStyle(e)
        return s.visibility === 'hidden' || Number(s.opacity) < 1
      }).length,
  )
const total = await page.evaluate(() => document.querySelectorAll('[data-reveal]').length)
const hiddenAtLoad = await hiddenCount()

for (let i = 0; i < 90; i++) {
  await page.mouse.wheel(0, 120)
  await page.waitForTimeout(16)
}
await page.waitForTimeout(1500)
const stuckAfterScroll = await hiddenCount()

const openRows = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('li > button[aria-expanded]')].map((b) => b.getAttribute('aria-expanded')).join(','),
  )
await page.evaluate(() => window.scrollTo(0, 0))
await page.waitForTimeout(1200)
const rowsBefore = await openRows()
await page.mouse.move(700, 600)
await page.mouse.wheel(0, 300)
await page.waitForTimeout(900)
const rowsAfterScrollOnly = await openRows()

let rowsAfterRealHover = 'no visible row'
for (const row of await page.$$('li > button[aria-expanded]')) {
  if ((await row.getAttribute('aria-expanded')) !== 'false') continue
  await row.scrollIntoViewIfNeeded()
  await page.waitForTimeout(900)
  const box = await row.boundingBox()
  if (box && box.y > 0 && box.y < 800) {
    await page.mouse.move(box.x + 40, box.y + 10)
    await page.mouse.move(box.x + 80, box.y + 14)
    await page.waitForTimeout(700)
    rowsAfterRealHover = await openRows()
    break
  }
}

const ringTransform = await page.evaluate(() => {
  const ring = document.querySelector('[style*="--z-cursor"] > div')
  return ring ? getComputedStyle(ring).transform : 'none'
})

console.log(
  JSON.stringify(
    { total, hiddenAtLoad, stuckAfterScroll, rowsBefore, rowsAfterScrollOnly, rowsAfterRealHover, ringTransform, errors },
    null,
    2,
  ),
)
await browser.close()
