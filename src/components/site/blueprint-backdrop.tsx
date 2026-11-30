import { useRouterState } from '@tanstack/react-router'
import { BlueprintCluster } from './blueprint-symbols'
import { BlueprintMotifField } from './blueprint-motif-field'
import { getBlueprintSheet } from '../../content/blueprint-sheets'

/**
 * Fixed drawing-board sheet behind every route: paper grid, frame and one
 * drafted motif cluster per page. Decorative only, and static: the cluster
 * renders fully drawn (bp-static) so the sheet never builds up piece by piece.
 */
export function BlueprintBackdrop() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { cluster, sheet } = getBlueprintSheet(pathname)

  return (
    <div
      aria-hidden="true"
      className="bp-static bg-blueprint-paper pointer-events-none fixed inset-0 select-none overflow-hidden [contain:strict]"
      style={{ zIndex: 'var(--z-grid)' }}
    >
      {/* scattered code + design-system motifs, upright and tilted, faint (4%) */}
      <BlueprintMotifField seed={sheet} width={1600} height={1000} cols={7} rows={5} className="absolute inset-0 h-full w-full text-ink opacity-[0.04]" />
      {/* drafted motif cluster for the current route (the margins outside the frame are frosted by BlueprintFrameGlass) */}
      <BlueprintCluster
        id={cluster}
        className="absolute bottom-24 right-6 w-[58vw] max-w-[560px] text-ink opacity-[0.04] md:bottom-auto md:right-[4vw] md:top-[16vh] md:w-[44vw]"
      />
    </div>
  )
}

/** One frosted strip: the paper tint over a blur of whatever scrolls behind it. */
const GLASS = 'absolute bg-bg/45 backdrop-blur-[6px] backdrop-saturate-150'

/**
 * Frosted glass over the margins outside the sheet frame (left, right and below the frame rules), above the page
 * content: text that scrolls out of the sheet blurs behind the glass instead of running on, sharp, past the frame.
 * The frame rules sit on the glass edge, and the navbar is the same glass along the top.
 */
export function BlueprintFrameGlass() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 select-none" style={{ zIndex: 'calc(var(--z-nav) - 1)' }}>
      <div className={`${GLASS} inset-y-0 left-0 w-3 sm:w-5`} />
      <div className={`${GLASS} inset-y-0 right-0 w-3 sm:w-5`} />
      <div className={`${GLASS} inset-x-3 bottom-0 h-3 sm:inset-x-5 sm:h-5`} />
      {/* sheet frame: three rules that run edge to edge (the navbar border is the top one; above the content, on the glass edge), crossing at the corners like drafting crop lines */}
      <div className="absolute inset-y-0 left-3 w-px bg-line-strong sm:left-5" />
      <div className="absolute inset-y-0 right-3 w-px bg-line-strong sm:right-5" />
      <div className="absolute inset-x-0 bottom-3 h-px bg-line-strong sm:bottom-5" />
    </div>
  )
}
