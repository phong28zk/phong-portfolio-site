/** Per-route drawing sheet: one motif cluster plus title-block text (data only). */

export type BlueprintClusterId = 'home' | 'on-track' | 'off-track' | 'garage' | 'contact'

export interface BlueprintSheet {
  /** Sheet name printed in the title block. */
  sheet: string
  cluster: BlueprintClusterId
  /** Short "git blame" tag shown beside the title block. */
  blame: string
}

export const DRAWING_NUMBER = 'DWG TNP-28'
export const DRAWING_REV = 'REV 2026.11'
export const DRAWN_BY = 'tran.nam.phong'

const sheets: Record<string, BlueprintSheet> = {
  '/': { sheet: 'HOME', cluster: 'home', blame: 'a1f3c9 · feat(site): blueprint' },
  '/on-track': { sheet: 'ON-TRACK', cluster: 'on-track', blame: '7be21d · feat(work): ship log' },
  '/off-track': { sheet: 'OFF-TRACK', cluster: 'off-track', blame: '3c90aa · feat(me): terminal' },
  '/garage': { sheet: 'GARAGE', cluster: 'garage', blame: '5d18f2 · feat(kit): stack' },
  '/contact': { sheet: 'CONTACT', cluster: 'contact', blame: '9e44b7 · feat(mail): send' },
}

const fallback: BlueprintSheet = sheets['/']

/** Resolve the sheet for a pathname, tolerating trailing slashes and unknown routes. */
export function getBlueprintSheet(pathname: string): BlueprintSheet {
  const key = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return sheets[key] ?? fallback
}
