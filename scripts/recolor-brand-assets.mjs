/**
 * Recolours the orange TNP28 brand art to the Red Bull RB22 gold.
 *
 * Transparent PNGs keep their alpha and get a flat gold fill. The opaque
 * og-image maps each pixel's orange strength onto a navy-to-gold ramp, which
 * keeps the anti-aliased edges. Run once; the outputs are committed.
 *
 * Usage: node scripts/recolor-brand-assets.mjs
 */
import sharp from 'sharp'
import { renameSync, existsSync } from 'node:fs'

const GOLD = [238, 179, 0] // matches --color-accent (oklch 0.8 0.15 85)
const NAVY = [4, 10, 30] // matches --color-bg

async function recolourTransparent(file) {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true })
  for (let i = 0; i < data.length; i += info.channels) {
    data[i] = GOLD[0]
    data[i + 1] = GOLD[1]
    data[i + 2] = GOLD[2]
  }
  await sharp(data, { raw: info }).png({ compressionLevel: 9 }).toFile(`${file}.tmp`)
  swap(file)
}

async function recolourOpaque(file) {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true })
  for (let i = 0; i < data.length; i += info.channels) {
    // Source art is orange (255,128,0) on near-black: red channel is the strength.
    const t = Math.min(1, Math.max(0, (data[i] - 8) / (255 - 8)))
    for (let k = 0; k < 3; k++) data[i + k] = Math.round(NAVY[k] + t * (GOLD[k] - NAVY[k]))
  }
  await sharp(data, { raw: info }).png({ compressionLevel: 9 }).toFile(`${file}.tmp`)
  swap(file)
}

function swap(file) {
  if (!existsSync(`${file}.tmp`)) throw new Error(`missing ${file}.tmp`)
  renameSync(`${file}.tmp`, file)
}

for (const f of ['public/media/tnp28-logo.png', 'public/favicon.png', 'public/apple-touch-icon.png'])
  await recolourTransparent(f)
await recolourOpaque('public/og-image.png')
console.log('recoloured brand assets')
