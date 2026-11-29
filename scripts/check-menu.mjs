// Acceptance check for the blueprint menu: no stale references, dialog semantics,
// shared left gutter, focus trap + focus return. Run: node scripts/check-menu.mjs
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const read = (p) => readFileSync(p, 'utf8')
const walk = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })

const failures = []
const check = (ok, msg) => {
  if (!ok) failures.push(msg)
}

const stale = walk('src').filter((f) =>
  /MenuShardsIcon|menu-shards-icon|bg-telemetry-grid/.test(read(f)),
)
check(stale.length === 0, `stale references in: ${stale.join(', ')}`)
check(!existsSync('src/components/site/menu-shards-icon.tsx'), 'menu-shards-icon.tsx still exists')
check(existsSync('src/components/site/menu-blueprint-icon.tsx'), 'menu-blueprint-icon.tsx missing')

const menu = read('src/components/site/fullscreen-menu.tsx')
check(/role="dialog"/.test(menu), 'menu lacks role="dialog"')
check(/aria-modal/.test(menu), 'menu lacks aria-modal')
check(/BlueprintCluster/.test(menu), 'menu does not render BlueprintCluster')
check(/key !== 'Tab'/.test(menu), 'menu lacks Tab focus trap')

const gutter = (menu.match(/const GUTTER\s*=\s*'([^']+)'/) ?? [])[1]
check(Boolean(gutter), 'GUTTER constant missing')
if (gutter) {
  const uses = menu.split('${GUTTER}').length - 1
  check(uses >= 3, `GUTTER used ${uses}x, need bar + links + foot (>=3)`)
}

const nav = read('src/components/site/site-nav.tsx')
check(/MenuBlueprintIcon/.test(nav), 'site-nav does not use MenuBlueprintIcon')
check(/trigger\?\.focus\(/.test(nav), 'site-nav does not return focus to trigger')

if (failures.length) {
  console.error('check-menu FAILED:\n- ' + failures.join('\n- '))
  process.exit(1)
}
console.log('check-menu OK')
