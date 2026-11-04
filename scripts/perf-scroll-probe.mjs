/**
 * Scroll smoothness probe.
 *
 * Opens each route in headless Chromium with a 4x CPU slowdown, wheel-scrolls it
 * top to bottom with the cursor parked over the page, and records requestAnimationFrame
 * deltas, long animation frames and layout shifts for the scroll window only.
 *
 * Usage: node scripts/perf-scroll-probe.mjs [--base http://localhost:3000] [--cpu 4]
 *          [--routes /,/on-track] [--runs 2] [--md path/to/report.md]
 */
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'

const args = process.argv.slice(2)
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : fallback
}

const base = arg('base', 'http://localhost:3000')
const cpu = Number(arg('cpu', '4'))
const runs = Number(arg('runs', '2'))
const mdPath = arg('md', '')
const routes = arg('routes', '/,/on-track,/off-track,/garage,/contact').split(',')

const percentile = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))]

async function probeRoute(browser, route) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })

  // Skip the one-time intro and install the recorders before any page script runs.
  await page.addInitScript(() => {
    sessionStorage.setItem('rs-played', '1')
    window.__probe = { frames: [], loaf: [], shifts: 0, shiftSources: {}, recording: false }
    let last = 0
    const tick = (t) => {
      if (window.__probe.recording && last) window.__probe.frames.push(t - last)
      last = t
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    try {
      new PerformanceObserver((list) => {
        if (!window.__probe.recording) return
        for (const e of list.getEntries()) window.__probe.loaf.push(e.duration)
      }).observe({ type: 'long-animation-frame', buffered: false })
    } catch {}
    try {
      new PerformanceObserver((list) => {
        if (!window.__probe.recording) return
        for (const e of list.getEntries()) {
          if (e.hadRecentInput) continue
          window.__probe.shifts += e.value
          // Name the moved element so a shift can be traced to its component.
          for (const s of e.sources ?? []) {
            const n = s.node
            const name = n
              ? `${n.nodeName.toLowerCase()}${n.className && typeof n.className === 'string' ? '.' + n.className.trim().split(/\s+/).slice(0, 3).join('.') : ''}`
              : 'unknown'
            window.__probe.shiftSources[name] = +((window.__probe.shiftSources[name] ?? 0) + e.value).toFixed(4)
          }
        }
      }).observe({ type: 'layout-shift', buffered: false })
    } catch {}
  })

  await page.goto(base + route, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  await page.mouse.move(720, 520)

  await page.evaluate(() => {
    window.__probe.recording = true
  })

  let steps = 0
  for (; steps < 600; steps++) {
    await page.mouse.wheel(0, 110)
    await page.waitForTimeout(16)
    const atEnd = await page.evaluate(
      () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2,
    )
    if (atEnd) break
  }
  await page.waitForTimeout(700)

  const result = await page.evaluate(() => {
    window.__probe.recording = false
    return window.__probe
  })
  await context.close()

  const frames = result.frames.slice().sort((a, b) => a - b)
  return {
    route,
    frames: frames.length,
    p50: +percentile(frames, 0.5).toFixed(1),
    p95: +percentile(frames, 0.95).toFixed(1),
    p99: +percentile(frames, 0.99).toFixed(1),
    max: +frames[frames.length - 1].toFixed(1),
    over33: frames.filter((f) => f > 33.4).length,
    over50: frames.filter((f) => f > 50).length,
    loafOver50: result.loaf.filter((d) => d > 50).length,
    cls: +result.shifts.toFixed(4),
    shiftSources: result.shiftSources,
  }
}

const browser = await chromium.launch()
const rows = []
for (const route of routes) {
  const samples = []
  for (let i = 0; i < runs; i++) samples.push(await probeRoute(browser, route))
  // Keep the worst run so a lucky pass cannot hide jank.
  samples.sort((a, b) => b.p95 - a.p95)
  rows.push(samples[0])
}
await browser.close()

console.table(rows.map(({ shiftSources, ...r }) => r))
for (const r of rows) {
  const top = Object.entries(r.shiftSources).sort((a, b) => b[1] - a[1]).slice(0, 5)
  if (top.length) console.log(`${r.route} layout-shift sources:`, top)
}
if (mdPath) {
  const header = '| Route | Frames | p50 ms | p95 ms | p99 ms | Max ms | >33 ms | >50 ms | LoAF >50 | CLS |\n|---|---|---|---|---|---|---|---|---|---|\n'
  const body = rows
    .map(
      (r) =>
        `| ${r.route} | ${r.frames} | ${r.p50} | ${r.p95} | ${r.p99} | ${r.max} | ${r.over33} | ${r.over50} | ${r.loafOver50} | ${r.cls} |`,
    )
    .join('\n')
  writeFileSync(mdPath, `${header}${body}\n`)
}
