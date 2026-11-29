// Acceptance checks for the No.28 glyph and SVG logo (run: node scripts/check-race-number-28.mjs).
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const failures = []
const check = (ok, msg) => { if (!ok) failures.push(msg) }

const walk = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })

for (const f of ['src/components/site/race-number-28.tsx', 'src/components/site/race-number-28-paths.ts', 'public/media/tnp28-logo.svg', 'public/media/tnp28-logo-black.svg', 'public/favicon.png', 'public/apple-touch-icon.png', 'public/og-image.png'])
  check(existsSync(f), `missing ${f}`)

for (const f of ['public/media/tnp28-logo.png', 'public/media/tnp28-logo-black.png']) check(!existsSync(f), `old raster still present: ${f}`)

for (const f of [...walk('src'), ...walk('public')].filter((p) => /\.(tsx?|css|html|svg|json)$/.test(p))) {
  const t = readFileSync(f, 'utf8')
  if (/tnp28-logo(-black)?\.png/.test(t)) failures.push(`png logo ref in ${f}`)
  if (/font-signature[^"]*">28/.test(t) && !f.endsWith('race-start-intro.tsx')) failures.push(`text 28 in ${f}`)
}
const rt = readFileSync('src/components/site/route-transition.tsx', 'utf8')
check(!rt.includes('bg-telemetry-grid'), 'route-transition still uses bg-telemetry-grid')
for (const svg of ['public/media/tnp28-logo.svg', 'public/media/tnp28-logo-black.svg'])
  if (existsSync(svg)) check(!/<text|font-family/.test(readFileSync(svg, 'utf8')), `${svg} needs outlined text`)

if (failures.length) {
  console.error('FAIL\n- ' + failures.join('\n- '))
  process.exit(1)
}
console.log('OK')
