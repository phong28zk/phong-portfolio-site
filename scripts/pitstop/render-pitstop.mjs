/**
 * Renders the pit-stop highlight video used by the route transition.
 *
 *   node scripts/pitstop/render-pitstop.mjs --stills 0.3,1.0,1.8 --out <dir>   check single frames (PNG)
 *   node scripts/pitstop/render-pitstop.mjs                                    landscape MP4 + poster WebP
 *   node scripts/pitstop/render-pitstop.mjs --portrait                         portrait MP4 for phones
 *
 * Opens scripts/pitstop/pitstop-scene.html in headless Chromium (software GL), calls window.setTime(t) for every
 * frame at 60 fps, and pipes the screenshots into ffmpeg (ffmpeg-static). Needs assets-src/rb22/rb22-wheels-split-full.glb.
 */
import { chromium } from 'playwright'
import ffmpegPath from 'ffmpeg-static'
import sharp from 'sharp'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { GL_ARGS } from '../car-viewer.mjs'

const argv = process.argv.slice(2)
const flag = (name) => argv.includes(name)
const value = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined)

const root = resolve('.')
const here = resolve('scripts/pitstop')
const MODEL = resolve('assets-src/rb22/rb22-wheels-split-full.glb')
const OUT_DIR = resolve('public/media/pitstop')
const FPS = 60
const portrait = flag('--portrait')
const W = portrait ? 1080 : 1920
const H = portrait ? 1920 : 1080

const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary', '.html': 'text/html', '.woff2': 'font/woff2' }
const files = {
  '/': join(here, 'pitstop-scene.html'),
  '/scene.mjs': join(here, 'scene.mjs'),
  '/font/geist-mono-600.woff2': join(root, 'node_modules/@fontsource/geist-mono/files/geist-mono-latin-600-normal.woff2'),
}
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x')
  let file = files[url.pathname]
  if (!file && url.pathname.startsWith('/mod/')) file = join(root, 'node_modules', url.pathname.slice(5))
  if (!file && url.pathname === '/model') file = MODEL
  if (!file || !existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' })
  createReadStream(file).pipe(res)
})
await new Promise((r) => server.listen(0, r))
const port = server.address().port

// Installed Google Chrome by default (no browser download needed); --bundled uses Playwright's own Chromium.
// Chrome picks the GPU when there is one; --software forces SwiftShader for a reproducible render.
const browser = await chromium.launch({
  ...(flag('--bundled') ? {} : { channel: 'chrome' }),
  args: flag('--software') ? GL_ARGS : ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 300)))
page.on('console', (m) => { if (m.type() === 'error') console.log('console error', m.text().slice(0, 300)) })
await page.goto(`http://localhost:${port}/?w=${W}&h=${H}&model=/model`)
await page.waitForFunction(() => window.ready, null, { timeout: 300000 })
await page.evaluate(() => document.fonts.ready)
const duration = await page.evaluate(() => window.duration)
console.log(`scene ready, ${duration.toFixed(2)} s, ${W}x${H}`)

async function shot(t) {
  await page.evaluate((time) => window.setTime(time), t)
  return page.screenshot({ type: 'png' })
}

try {
  const stills = value('--stills')
  if (stills) {
    const out = value('--out')
    if (!out) throw new Error('pass --out <dir> with --stills')
    mkdirSync(out, { recursive: true })
    const { writeFileSync } = await import('node:fs')
    for (const t of stills.split(',').map(Number)) {
      const a = await page.evaluate((time) => window.setTime(time), t)
      const png = await page.screenshot({ type: 'png' })
      const name = join(out, `${portrait ? 'p' : 'l'}-t${t.toFixed(2)}.png`)
      writeFileSync(name, png)
      console.log(name, 'a =', a.toFixed(3))
    }
  } else {
    mkdirSync(OUT_DIR, { recursive: true })
    const count = Math.ceil(duration * FPS)
    const input = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-']
    const mp4 = ['-map', '0:v', '-c:v', 'libx264', '-preset', 'slow', '-crf', value('--crf') ?? '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', join(OUT_DIR, portrait ? 'pitstop-portrait.mp4' : 'pitstop-1080p.mp4')]
    const ff = spawn(ffmpegPath, [...input, ...mp4], { stdio: ['pipe', 'inherit', 'inherit'] })
    const done = new Promise((res, rej) => { ff.on('exit', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exit ${c}`)))) })
    const started = Date.now()
    for (let i = 0; i < count; i++) {
      const png = await shot(i / FPS)
      if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r))
      if (i % 20 === 0) console.log(`frame ${i}/${count}  ${((Date.now() - started) / 1000).toFixed(0)}s`)
      if (i === 0 && !portrait) await sharp(png).resize(1280).webp({ quality: 78 }).toFile(join(OUT_DIR, 'pitstop-poster.webp'))
    }
    ff.stdin.end()
    await done
    console.log(`encoded ${count} frames (${duration.toFixed(2)} s)`)
  }
} finally {
  await browser.close()
  server.close()
}
