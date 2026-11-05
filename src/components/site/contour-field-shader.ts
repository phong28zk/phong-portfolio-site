// Raw WebGL2 shader pair for the background contour field (see contour-field.tsx). No three.js: the field is
// one full-screen triangle, so the page does not pull the heavy library for a decoration.

export const CONTOUR_VERTEX = /* glsl */ `#version 300 es
// One oversized triangle covers the whole viewport.
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

// Domain-warped value noise read as a height map, drawn as isolines (a topographic map). Every fifth line is an
// "index" line and a touch stronger, as on a real contour map. Alpha stays low so text on top is never contested.
export const CONTOUR_FRAGMENT = /* glsl */ `#version 300 es
precision mediump float;
uniform vec2 uRes;      // canvas size in pixels
uniform float uTime;    // seconds, advanced slowly
uniform vec2 uPointer;  // pointer in canvas pixels (bottom-left origin), or far off-screen
uniform float uPointerAmount; // 0..1, fades the pointer glow in and out
uniform vec3 uColor;
uniform float uBase;    // line alpha away from the pointer
uniform float uBoost;   // extra alpha right under the pointer
out vec4 outColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

float fbm(vec2 p, int octaves) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < octaves; i++) {
    v += a * noise(p);
    p = p * 2.02 + vec2(17.1, 9.7);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes.y;           // height-normalised, so the pattern never stretches
  vec2 p = uv * 1.5;
  float t = uTime * 0.035;

  // The warp field is smooth, so two octaves are enough; only the height map needs the fine detail.
  vec2 q = vec2(fbm(p + vec2(0.0, t), 2), fbm(p + vec2(5.2, 1.3) - t, 2));
  float h = fbm(p + 2.2 * q + vec2(t * 0.6, -t * 0.4), 4);

  const float LEVELS = 16.0;
  float f = h * LEVELS;
  float w = fwidth(f);
  float d = abs(fract(f - 0.5) - 0.5) / max(w, 1e-4);   // distance to the nearest isoline, in pixels
  // Hairline: full strength about half a pixel either side of the isoline, gone by one and a quarter.
  float line = 1.0 - smoothstep(0.35, 1.25, d);

  float index = step(mod(floor(f + 0.5), 5.0), 0.5);
  float a = line * mix(1.0, 1.5, index);

  float g = exp(-pow(length(gl_FragCoord.xy - uPointer) / (uRes.y * 0.32), 2.0)) * uPointerAmount;
  float alpha = a * (uBase + uBoost * g);
  outColor = vec4(uColor * alpha, alpha);        // premultiplied
}`
