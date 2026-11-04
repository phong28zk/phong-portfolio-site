/**
 * Renders GLB files from several angles in headless Chromium, for visual checks
 * of livery, proportions and wheel nodes. Optionally spins the wheel nodes.
 *
 * Usage: node scripts/render-car-model.mjs --out <dir> <name=file.glb> [...]
 *        add --spin to rotate every node named "wheel-*" by 40 degrees about X
 */
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'

const argv = process.argv.slice(2)
const out = argv[argv.indexOf('--out') + 1]
if (!out) throw new Error('pass --out <dir>')
const spin = argv.includes('--spin')
const models = argv.filter((a) => a.includes('=') && !a.startsWith('--')).map((a) => a.split('='))
if (!models.length) throw new Error('pass name=file.glb')
mkdirSync(out, { recursive: true })

const root = resolve('.')
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary', '.html': 'text/html' }
const page = `<!doctype html><body style="margin:0;background:#101B37">
<script type="importmap">{"imports":{"three":"/mod/three/build/three.module.js","three/addons/":"/mod/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
const params = new URLSearchParams(location.search)
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setSize(640, 400); document.body.appendChild(renderer.domElement)
renderer.toneMapping = THREE.ACESFilmicToneMapping
const scene = new THREE.Scene(); scene.background = new THREE.Color('#101B37')
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await loader.loadAsync(params.get('model'))
if (params.get('spin')) gltf.scene.traverse((o) => { if (o.name.startsWith('wheel-')) o.rotation.x += 0.7 })
scene.add(gltf.scene)
const box = new THREE.Box3().setFromObject(gltf.scene); const c = box.getCenter(new THREE.Vector3()); const r = box.getSize(new THREE.Vector3()).length() * 0.62
const cam = new THREE.PerspectiveCamera(32, 640 / 400, 0.1, 100)
const views = { front34: [0.8, 0.45, 1], side: [1, 0.12, 0], top: [0.001, 1, 0.05], rear34: [-0.8, 0.45, -1] }
window.shoot = (v) => { const d = new THREE.Vector3(...views[v]).normalize().multiplyScalar(r); cam.position.copy(c).add(d); cam.lookAt(c); renderer.render(scene, cam) }
const names = []; gltf.scene.traverse((o) => o.name && names.push(o.name)); window.nodeNames = names
window.ready = true
</script></body>`

const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x')
  if (url.pathname === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end(page)
  let file = null
  if (url.pathname.startsWith('/mod/')) file = join(root, 'node_modules', url.pathname.slice(5))
  else if (url.pathname.startsWith('/model/')) file = resolve(decodeURIComponent(url.pathname.slice(7)))
  if (!file || !existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' })
  createReadStream(file).pipe(res)
})
await new Promise((r) => server.listen(0, r))
const port = server.address().port

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
for (const [name, file] of models) {
  const p = await browser.newPage({ viewport: { width: 640, height: 400 } })
  p.on('pageerror', (e) => console.log(name, 'pageerror', String(e).slice(0, 200)))
  await p.goto(`http://localhost:${port}/?model=/model/${encodeURIComponent(resolve(file))}${spin ? '&spin=1' : ''}`)
  await p.waitForFunction(() => window.ready, null, { timeout: 120000 })
  console.log(name, 'wheel nodes:', (await p.evaluate(() => window.nodeNames)).filter((n) => n.startsWith('wheel-')).length)
  for (const view of ['front34', 'side', 'top', 'rear34']) {
    await p.evaluate((v) => window.shoot(v), view)
    await p.screenshot({ path: join(out, `${name}-${view}${spin ? '-spin' : ''}.png`) })
  }
  await p.close()
}
await browser.close()
server.close()
console.log('rendered to', out)
