/**
 * Minimal local viewer for GLB files, shared by the render scripts.
 *
 * `startViewer()` serves a page that loads a model with three.js (meshopt and
 * WebP textures supported) and exposes `window.shoot([x, y, z])` which renders
 * the model from a direction vector. Query parameters:
 *   model        server path of the GLB (use `modelUrl(file)`)
 *   w, h         canvas size in px (default 640x400)
 *   transparent  1 for a transparent background
 *   dist         camera distance as a multiple of the model's bounding diagonal (default 0.62)
 *   exposure     tone-mapping exposure (default 1)
 *   key          intensity of an extra directional key light (default none)
 *   rim          intensity of a cool back light that outlines the silhouette (default none)
 *   hide         comma-separated material names to hide (e.g. sponsor decals)
 *   spin         1 to rotate every "wheel-*" node by 0.7 rad about X
 */
import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'

const root = resolve('.')
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary', '.html': 'text/html' }

const page = `<!doctype html><body style="margin:0;background:#101B37">
<script type="importmap">{"imports":{"three":"/mod/three/build/three.module.js","three/addons/":"/mod/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
const q = new URLSearchParams(location.search)
const W = Number(q.get('w') || 640), H = Number(q.get('h') || 400)
const transparent = q.get('transparent') === '1'
if (transparent) document.body.style.background = 'transparent'
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: transparent, preserveDrawingBuffer: true })
renderer.setPixelRatio(1); renderer.setSize(W, H); document.body.appendChild(renderer.domElement)
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = Number(q.get('exposure') || 1)
const scene = new THREE.Scene()
if (transparent) renderer.setClearColor(0x000000, 0); else scene.background = new THREE.Color('#101B37')
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
const gltf = await loader.loadAsync(q.get('model'))
if (q.get('spin')) gltf.scene.traverse((o) => { if (o.name.startsWith('wheel-')) o.rotation.x += 0.7 })
const hide = new Set((q.get('hide') || '').split(',').filter(Boolean))
if (hide.size) gltf.scene.traverse((o) => { if (o.isMesh && hide.has(o.material.name)) o.visible = false })
scene.add(gltf.scene)
const box = new THREE.Box3().setFromObject(gltf.scene)
const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() * Number(q.get('dist') || 0.62)
const keyLight = Number(q.get('key') || 0)
if (keyLight) {
  const sun = new THREE.DirectionalLight(0xffffff, keyLight)
  sun.position.copy(c).add(new THREE.Vector3(-0.6, 1, 0.9).multiplyScalar(r))
  scene.add(sun)
}
const rimLight = Number(q.get('rim') || 0)
if (rimLight) {
  const rim = new THREE.DirectionalLight(0x8fb4ff, rimLight)
  rim.position.copy(c).add(new THREE.Vector3(-0.9, 0.5, -1).multiplyScalar(r))
  scene.add(rim)
}
const cam = new THREE.PerspectiveCamera(32, W / H, 0.1, 100)
window.shoot = (v) => {
  cam.position.copy(c).add(new THREE.Vector3(...v).normalize().multiplyScalar(r)); cam.lookAt(c); renderer.render(scene, cam)
}
const names = []; gltf.scene.traverse((o) => o.name && names.push(o.name)); window.nodeNames = names
window.ready = true
</script></body>`

export const modelUrl = (file) => `/model/${encodeURIComponent(resolve(file))}`

export async function startViewer() {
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
  return { port: server.address().port, close: () => server.close() }
}

export const GL_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
