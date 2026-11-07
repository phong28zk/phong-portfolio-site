import { Color, MathUtils } from 'three'
import type { MeshPhysicalMaterial } from 'three'

/** Pirelli's compounds as the pit wall shows them: red Soft, yellow Medium, white Hard, green Intermediate, blue Wet. */
export type TyreCompound = 'soft' | 'medium' | 'hard' | 'intermediate' | 'wet'

export const TYRE_COMPOUNDS: readonly TyreCompound[] = ['soft', 'medium', 'hard', 'intermediate', 'wet']
/** The slicks, fitted when the track is dry. */
export const DRY_COMPOUNDS: readonly TyreCompound[] = ['soft', 'medium', 'hard']

export const TYRE_COMPOUND_INFO: Record<TyreCompound, { label: string; letter: string; css: string }> = {
  soft: { label: 'Soft', letter: 'S', css: '#ff3b4e' },
  medium: { label: 'Medium', letter: 'M', css: '#ffd12e' },
  hard: { label: 'Hard', letter: 'H', css: '#f4f4f0' },
  intermediate: { label: 'Inter', letter: 'I', css: '#3ddc6a' },
  wet: { label: 'Wet', letter: 'W', css: '#3d8bff' },
}

/** Colour of the marking band on the sidewall (sRGB hex; three converts it to the linear working space). */
const BAND_COLOUR: Record<TyreCompound, string> = {
  soft: '#e8202f',
  medium: '#ffc619',
  hard: '#f1f1ec',
  intermediate: '#1fb04a',
  wet: '#1f6fe8',
}

/**
 * A fresh tyre against the worn look of the exported material (its albedo and bump are lifted so a tyre that has done a
 * stint reads as scuffed grey rubber). A new one is deep black, smooth and satin: no speckle, a darker, tighter sheen.
 */
const FRESH_ALBEDO = 0.5
const FRESH_ROUGHNESS = 0.34
const FRESH_BUMP = 0.12

/** Texture lookups per fragment when the sidewall is fully motion-blurred (one tap per 7.5 degrees of the wheel). */
const SMEAR_TAPS = 48

/**
 * One tyre's own sidewall material: a clone of the exported rubber material whose marking band can be recoloured
 * to any compound, scuffed to look used, and motion-blurred around the wheel. Every skin shares one shader program.
 */
export interface TyreSkin {
  material: MeshPhysicalMaterial
  /**
   * Recolours the marking band. `wear` (0..1) is the stint-old look of tyres about to come off: a dulled band and scuffed,
   * grey, grainy rubber. At 0 the tyre is brand new: smooth, black, satin.
   */
  setCompound(compound: TyreCompound, wear: number): void
  /**
   * Motion blur, 0..1: the sidewall texture is averaged all the way around the wheel, so the lettering and the marking
   * band melt into a steady ring instead of strobing frame to frame when the wheel turns faster than the eye can follow.
   */
  setSmear(amount: number): void
}

const UNIFORMS = /* glsl */ `
uniform vec3 uBand;
uniform float uBandMix;
uniform float uWear;
uniform float uSmear;
`

/**
 * Replaces the map lookup. The sidewall UVs are unrolled around the wheel (u runs once round the circumference, v from
 * the rim out to the tread), so averaging the texture over u is exactly a rotational motion blur.
 */
const MAP_FRAGMENT = /* glsl */ `
#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, vMapUv );
  if ( uSmear > 0.003 ) {
    vec4 around = vec4( 0.0 );
    // Each tap also filters over its own slice of the circumference (a gradient one tap wide along u, the pixel's own across
    // v), so the lettering melts into a smooth ring instead of a string of beads that crawls as the wheel turns.
    vec2 footprint = fwidth( vMapUv );
    vec2 alongU = vec2( max( footprint.x, 1.0 / ${SMEAR_TAPS}.0 ), 0.0 );
    vec2 alongV = vec2( 0.0, footprint.y );
    for ( int i = 0; i < ${SMEAR_TAPS}; i ++ ) around += textureGrad( map, vMapUv + vec2( float( i ) / ${SMEAR_TAPS}.0, 0.0 ), alongU, alongV );
    sampledDiffuseColor = mix( sampledDiffuseColor, around / ${SMEAR_TAPS}.0, uSmear );
  }
  diffuseColor *= sampledDiffuseColor;
  // The marking band is the red excess over the neutral rubber/lettering underneath. Swapping exactly that excess for the
  // compound's colour is continuous: soft edges, blurred pixels and half-smeared lettering all recolour in proportion, with
  // no threshold to leave a red ghost behind.
  float markNeutral = max( diffuseColor.g, diffuseColor.b );
  float markExcess = max( diffuseColor.r - markNeutral, 0.0 );
  float band = clamp( markExcess * 4.0, 0.0, 1.0 );
  diffuseColor.rgb += uBandMix * ( uBand * ( markExcess * 0.5 ) - vec3( markExcess, 0.0, 0.0 ) );
  diffuseColor.rgb *= 1.0 - 0.34 * uWear * band;
#endif
`

/** Builds the skin for one wheel from the exported sidewall material (the original is left untouched). */
export function createTyreSkin(source: MeshPhysicalMaterial): TyreSkin {
  const material = source.clone()
  // What the exported (worn) material looks like; `setCompound` blends from the fresh look toward it with `wear`.
  const worn = { color: source.color.clone(), roughness: source.roughness, bumpScale: source.bumpScale }
  const uniforms = {
    uBand: { value: new Color(BAND_COLOUR.soft) },
    uBandMix: { value: 0 },
    uWear: { value: 0 },
    uSmear: { value: 0 },
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${UNIFORMS}`)
      .replace('#include <map_fragment>', MAP_FRAGMENT)
  }
  // The same patch for every skin, so the eight wheels compile one program between them.
  material.customProgramCacheKey = () => 'tyre-skin'
  return {
    material,
    setCompound(compound, wear) {
      uniforms.uBand.value.set(BAND_COLOUR[compound])
      // Soft is the exported livery: it only needs the recolour once it is shown as something else.
      uniforms.uBandMix.value = compound === 'soft' ? 0 : 1
      uniforms.uWear.value = wear
      // Plain property changes, not shader inputs: no recompile.
      material.color.copy(worn.color).multiplyScalar(MathUtils.lerp(FRESH_ALBEDO, 1, wear))
      material.roughness = MathUtils.lerp(FRESH_ROUGHNESS, worn.roughness, wear)
      material.bumpScale = MathUtils.lerp(FRESH_BUMP, worn.bumpScale, wear)
    },
    setSmear(amount) {
      uniforms.uSmear.value = amount
    },
  }
}
