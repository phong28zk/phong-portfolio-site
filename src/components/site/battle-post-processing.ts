import {
  BufferGeometry,
  DepthTexture,
  Float32BufferAttribute,
  HalfFloatType,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
} from 'three'
import type { PerspectiveCamera, WebGLRenderer } from 'three'

/**
 * The look of the shot, done after the scene is drawn: soft bloom and blue anamorphic streaks off every bright light,
 * depth of field and motion blur on everything that is not the cars, chromatic aberration, a teal-and-orange grade, grain,
 * vignette, letterbox bars and the glitch tearing. The scene goes into a half-float target so lights can be far brighter
 * than white before they are tone mapped, which is what makes them bloom.
 */

/** Meshes on this layer (the cars and the tarmac) stay clean: the glitch layer never touches them. */
export const CLEAN_LAYER = 1

export interface PostParams {
  time: number
  glitch: number
  seed: number
  flash: number
  fade: number
  bars: number
  /** Distance from the camera to the cars, metres: what stays sharp. */
  focus: number
  blur: { x: number; y: number; amount: number; radial: number }
}

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`

const BRIGHT = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb
         + texture2D(tSrc, vUv + uTexel * vec2( 1.0, -1.0)).rgb
         + texture2D(tSrc, vUv + uTexel * vec2(-1.0,  1.0)).rgb
         + texture2D(tSrc, vUv + uTexel * vec2( 1.0,  1.0)).rgb;
  c *= 0.25;
  float peak = max(max(c.r, c.g), c.b);
  gl_FragColor = vec4(c * smoothstep(1.7, 4.2, peak), 1.0);
}`

const BLUR = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uStep;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tSrc, vUv).rgb * 0.227027;
  c += (texture2D(tSrc, vUv + uStep * 1.3846).rgb + texture2D(tSrc, vUv - uStep * 1.3846).rgb) * 0.3162162;
  c += (texture2D(tSrc, vUv + uStep * 3.2308).rgb + texture2D(tSrc, vUv - uStep * 3.2308).rgb) * 0.0702703;
  gl_FragColor = vec4(c, 1.0);
}`

// a long horizontal smear, the streak an anamorphic lens draws off a bright light
const STREAK = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
  vec3 c = vec3(0.0);
  float total = 0.0;
  for (int i = -16; i <= 16; i++) {
    float f = float(i);
    float w = exp(-abs(f) * 0.13);
    c += texture2D(tSrc, vUv + vec2(f * 3.0 * uTexel.x, 0.0)).rgb * w;
    total += w;
  }
  gl_FragColor = vec4(c / total, 1.0);
}`

const FINAL = /* glsl */ `
precision highp float;
uniform sampler2D tCar;
uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform sampler2D tGlow;
uniform sampler2D tWide;
uniform sampler2D tStreak;
uniform vec2 uRes;
uniform float uTime, uGlitch, uSeed, uFlash, uFade, uBars, uFocus, uNear, uFar, uScale;
uniform vec2 uBlurDir;
uniform float uBlurAmount, uRadial;
varying vec2 vUv;

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// 1 on a car or the tarmac, with the edge pushed out a couple of pixels so the anti-aliased rim counts too
float carMask(vec2 p) {
  vec2 o = 2.5 / uRes;
  float m = texture2D(tCar, p).r;
  m = max(m, texture2D(tCar, p + vec2(o.x, 0.0)).r);
  m = max(m, texture2D(tCar, p - vec2(o.x, 0.0)).r);
  m = max(m, texture2D(tCar, p + vec2(0.0, o.y)).r);
  return max(m, texture2D(tCar, p - vec2(0.0, o.y)).r);
}

vec3 fetch(vec2 uv) { return texture2D(tScene, clamp(uv, 0.001, 0.999)).rgb; }

void main() {
  float g = uGlitch;

  // tearing: thin rows shoved sideways, and now and then a whole block thrown off
  vec2 uv = vUv;
  float rid = floor(uv.y * 38.0);
  if (hash(rid + uSeed * 17.0) < g * 0.5) uv.x += (hash(rid * 3.1 + uSeed * 5.0) - 0.5) * 0.4 * g;
  vec2 bid = floor(uv * vec2(7.0, 11.0));
  float blockOn = step(hash2(bid + uSeed * 3.0), g * 0.2) * step(0.2, g);
  uv += blockOn * (vec2(hash2(bid + 1.0), hash2(bid + 2.0)) - 0.5) * 0.14 * g;

  // cars and tarmac are never glitched: a pixel on them, or one that would pull them in from elsewhere, stays where it is
  if (carMask(vUv) > 0.5 || carMask(uv) > 0.5) {
    uv = vUv;
    blockOn = 0.0;
    g = 0.0;
  }

  // channels pulled apart, more toward the edges and more when the picture tears
  vec2 ca = (uv - 0.5) * (0.006 + g * 0.03) + vec2((hash(uSeed) - 0.5) * 0.012 * g, 0.0);

  // what is out of focus: depth gives the distance, and the blur grows with the gap from the cars
  float depth = texture2D(tDepth, clamp(uv, 0.001, 0.999)).x;
  float dist = uNear * uFar / (uFar - depth * (uFar - uNear));
  float coc = clamp(abs(dist - uFocus) / (uFocus * 0.5 + 3.0), 0.0, 1.0);

  vec3 hdr;
  if (coc < 0.03) {
    hdr = vec3(fetch(uv + ca).r, fetch(uv).g, fetch(uv - ca).b);
  } else {
    hdr = vec3(0.0);
    float jitter = hash2(uv * uRes + uTime);
    for (int i = 0; i < 9; i++) {
      float f = (float(i) + jitter) / 9.0 - 0.5;
      float a = float(i) * 2.3999632;
      float r = sqrt((float(i) + 0.5) / 9.0);
      vec2 off = uBlurDir * (f * uBlurAmount * coc * uScale) / uRes + (uv - 0.5) * f * uRadial * coc
               + vec2(cos(a), sin(a)) * (r * 7.0 * coc * uScale) / uRes;
      hdr += vec3(fetch(uv + off + ca).r, fetch(uv + off).g, fetch(uv + off - ca).b);
    }
    hdr /= 9.0;
  }

  vec3 glow = texture2D(tGlow, uv).rgb * 0.5 + texture2D(tWide, uv).rgb * 0.4;
  vec3 streak = texture2D(tStreak, uv).rgb * vec3(0.3, 0.52, 1.0) * 0.8;
  hdr += glow * vec3(1.0, 0.9, 0.82) + streak;
  hdr *= 1.0 + 0.25 * g * (hash(uSeed * 1.7) - 0.5);

  // tone map, then to display values
  vec3 x = hdr;
  vec3 c = clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  c = pow(c, vec3(1.0 / 2.2));

  // grade: crushed blacks, a firm S curve, teal in the shadows and orange in the highlights
  float luma = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.45);
  c += (1.0 - luma) * (1.0 - luma) * vec3(-0.012, 0.02, 0.038);
  c += luma * luma * vec3(0.07, 0.025, -0.045);
  c = mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 1.12);
  c = max(c - 0.015, 0.0) / 0.985;

  // torn blocks swap colour channels, and a bright scan bar runs through now and then
  c = mix(c, c.gbr * vec3(1.1, 0.9, 1.3), blockOn * 0.5);
  c += step(hash(floor(uv.y * 90.0) + uSeed), g * 0.07) * vec3(0.12, 0.14, 0.2);

  // lens and film: vignette, fine scanlines that show up as the picture tears, grain
  vec2 q = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  c *= mix(1.0, smoothstep(1.05, 0.28, length(q)), 0.62);
  c *= 1.0 - g * 0.12 * (0.5 + 0.5 * sin(vUv.y * uRes.y * 1.5));
  c += (hash2(vUv * uRes + fract(uTime) * 91.0) - 0.5) * 0.075 * (1.0 - luma * 0.6);

  c = mix(c, vec3(1.0), uFlash);
  c *= 1.0 - uFade;
  if (vUv.y < uBars || vUv.y > 1.0 - uBars) c = vec3(0.0);
  gl_FragColor = vec4(c, 1.0);
}`

export interface BattlePost {
  /** Draws `scene` through the whole chain onto the canvas. */
  render(scene: Scene, camera: PerspectiveCamera, params: PostParams): void
  /** Re-creates the targets for a canvas of `width` x `height` drawing-buffer pixels. */
  resize(width: number, height: number): void
  dispose(): void
}

export function createBattlePost(renderer: WebGLRenderer): BattlePost {
  if (!renderer.capabilities.isWebGL2 || !(renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'))) {
    throw new Error('half-float render targets are not available')
  }
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const triangle = new BufferGeometry()
  triangle.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const quad = new Mesh(triangle)
  quad.frustumCulled = false
  const stage = new Scene()
  stage.add(quad)

  const make = (fragmentShader: string, uniforms: ShaderMaterial['uniforms']) =>
    new ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false })
  const bright = make(BRIGHT, { tSrc: { value: null }, uTexel: { value: new Vector2() } })
  const blur = make(BLUR, { tSrc: { value: null }, uStep: { value: new Vector2() } })
  const streak = make(STREAK, { tSrc: { value: null }, uTexel: { value: new Vector2() } })
  const final = make(FINAL, {
    tCar: { value: null },
    tScene: { value: null },
    tDepth: { value: null },
    tGlow: { value: null },
    tWide: { value: null },
    tStreak: { value: null },
    uRes: { value: new Vector2(1, 1) },
    uTime: { value: 0 },
    uGlitch: { value: 0 },
    uSeed: { value: 0 },
    uFlash: { value: 0 },
    uFade: { value: 0 },
    uBars: { value: 0 },
    uFocus: { value: 30 },
    uNear: { value: 0.1 },
    uFar: { value: 3000 },
    uScale: { value: 1 },
    uBlurDir: { value: new Vector2(1, 0) },
    uBlurAmount: { value: 0 },
    uRadial: { value: 0 },
  })

  const target = (width: number, height: number, depth = false) => {
    const rt = new WebGLRenderTarget(Math.max(2, width), Math.max(2, height), {
      type: HalfFloatType,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      depthBuffer: depth,
      samples: depth ? 4 : 0,
    })
    if (depth) rt.depthTexture = new DepthTexture(Math.max(2, width), Math.max(2, height))
    return rt
  }

  // white wherever a car or the tarmac is, drawn with a flat material, so the glitch layer can leave them alone
  const maskMaterial = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false })

  let targets: { car: WebGLRenderTarget; scene: WebGLRenderTarget; bright: WebGLRenderTarget; a: WebGLRenderTarget; b: WebGLRenderTarget; wideA: WebGLRenderTarget; wideB: WebGLRenderTarget; streak: WebGLRenderTarget } | null = null
  let size = new Vector2(1, 1)

  const drawTo = (material: ShaderMaterial, to: WebGLRenderTarget | null) => {
    quad.material = material
    renderer.setRenderTarget(to)
    renderer.render(stage, camera)
  }
  const blurPass = (from: WebGLRenderTarget, to: WebGLRenderTarget, dx: number, dy: number) => {
    blur.uniforms.tSrc.value = from.texture
    blur.uniforms.uStep.value.set(dx / from.width, dy / from.height)
    drawTo(blur, to)
  }

  const free = () => {
    if (!targets) return
    for (const rt of Object.values(targets)) {
      rt.depthTexture?.dispose()
      rt.dispose()
    }
    targets = null
  }

  return {
    resize(width, height) {
      free()
      size = new Vector2(width, height)
      const q = [Math.ceil(width / 4), Math.ceil(height / 4)] as const
      const e = [Math.ceil(width / 8), Math.ceil(height / 8)] as const
      targets = {
        car: new WebGLRenderTarget(Math.max(2, width), Math.max(2, height), { minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false }),
        scene: target(width, height, true),
        bright: target(...q),
        a: target(...q),
        b: target(...q),
        wideA: target(...e),
        wideB: target(...e),
        streak: target(...q),
      }
    },
    render(scene, camera3d, p) {
      if (!targets) return
      const t = targets
      renderer.setRenderTarget(t.scene)
      renderer.clear()
      renderer.render(scene, camera3d)

      // where the clean surfaces are: only that layer, every surface flat white, fog and shadow update off
      const { mask: cameraLayers } = camera3d.layers
      const { fog, background } = scene
      camera3d.layers.set(CLEAN_LAYER)
      scene.overrideMaterial = maskMaterial
      scene.fog = null
      scene.background = null
      renderer.shadowMap.autoUpdate = false
      renderer.setRenderTarget(t.car)
      renderer.clear()
      renderer.render(scene, camera3d)
      renderer.shadowMap.autoUpdate = true
      scene.overrideMaterial = null
      scene.fog = fog
      scene.background = background
      camera3d.layers.mask = cameraLayers

      // bright parts only, at a quarter size, then blurred twice for the glow
      bright.uniforms.tSrc.value = t.scene.texture
      bright.uniforms.uTexel.value.set(1 / t.scene.width, 1 / t.scene.height)
      drawTo(bright, t.bright)
      blurPass(t.bright, t.a, 1.5, 0)
      blurPass(t.a, t.b, 0, 1.5)
      blurPass(t.b, t.a, 2.5, 0)
      blurPass(t.a, t.b, 0, 2.5)
      // a wider, softer halo at an eighth
      bright.uniforms.tSrc.value = t.b.texture
      bright.uniforms.uTexel.value.set(1 / t.b.width, 1 / t.b.height)
      drawTo(bright, t.wideA)
      blurPass(t.wideA, t.wideB, 2, 0)
      blurPass(t.wideB, t.wideA, 0, 2)
      blurPass(t.wideA, t.wideB, 3, 0)
      blurPass(t.wideB, t.wideA, 0, 3)
      // the anamorphic streak, from the sharper bright pass
      streak.uniforms.tSrc.value = t.bright.texture
      streak.uniforms.uTexel.value.set(1 / t.bright.width, 1 / t.bright.height)
      drawTo(streak, t.streak)

      const u = final.uniforms
      u.tCar.value = t.car.texture
      u.tScene.value = t.scene.texture
      u.tDepth.value = t.scene.depthTexture
      u.tGlow.value = t.b.texture
      u.tWide.value = t.wideA.texture
      u.tStreak.value = t.streak.texture
      u.uRes.value.copy(size)
      u.uTime.value = p.time
      u.uGlitch.value = p.glitch
      u.uSeed.value = p.seed
      u.uFlash.value = p.flash
      u.uFade.value = p.fade
      u.uBars.value = p.bars
      u.uFocus.value = p.focus
      u.uNear.value = camera3d.near
      u.uFar.value = camera3d.far
      u.uScale.value = size.y / 1080
      u.uBlurDir.value.set(p.blur.x, p.blur.y)
      u.uBlurAmount.value = p.blur.amount
      u.uRadial.value = p.blur.radial
      drawTo(final, null)
    },
    dispose() {
      free()
      for (const m of [bright, blur, streak, final, maskMaterial]) m.dispose()
      triangle.dispose()
    },
  }
}
