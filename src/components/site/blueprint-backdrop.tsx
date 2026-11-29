import { useRouterState } from '@tanstack/react-router'
import { BlueprintCluster } from './blueprint-symbols'
import { DRAWING_NUMBER, DRAWING_REV, DRAWN_BY, getBlueprintSheet } from '../../content/blueprint-sheets'

/** Editor-style line numbers, 01..60; clipped by the viewport. */
const GUTTER_LINES = Array.from({ length: 60 }, (_, i) => String(i + 1).padStart(2, '0'))

/**
 * Fixed drawing-board sheet behind every route: paper grid, frame, editor
 * gutter, title block and one drafted motif cluster per page. Decorative only.
 */
export function BlueprintBackdrop() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { sheet, cluster, blame } = getBlueprintSheet(pathname)

  return (
    <div
      aria-hidden="true"
      className="bg-blueprint-paper pointer-events-none fixed inset-0 select-none overflow-hidden [contain:strict]"
      style={{ zIndex: 'var(--z-grid)' }}
    >
      {/* sheet frame */}
      <div className="absolute inset-3 border border-line-strong sm:inset-5" />

      {/* editor line-number gutter */}
      <div className="absolute bottom-6 left-6 top-6 hidden w-6 flex-col overflow-hidden font-mono text-[0.62rem] leading-6 text-muted/50 lg:flex">
        {GUTTER_LINES.map((n) => (
          <span key={n}>{n}</span>
        ))}
      </div>

      {/* drafted motif cluster: re-mounted per route so strokes draw on once per sheet */}
      <BlueprintCluster
        key={cluster}
        id={cluster}
        className="absolute bottom-24 right-6 w-[58vw] max-w-[560px] text-ink opacity-[0.28] md:bottom-auto md:right-[4vw] md:top-[16vh] md:w-[44vw]"
      />

      {/* git blame tag + title block */}
      <div className="absolute bottom-5 right-5 flex flex-col items-end gap-1 font-mono text-[0.62rem] uppercase tracking-[0.14em] text-muted/80 sm:bottom-8 sm:right-8">
        <span className="hidden normal-case tracking-normal text-muted/60 sm:block">{blame}</span>
        <div className="border border-line-strong bg-bg px-3 py-1.5 leading-relaxed">
          <div className="text-ink/90">
            {DRAWING_NUMBER} · {DRAWING_REV}
          </div>
          <div>
            SHEET {sheet} · SCALE 1:1
          </div>
          <div className="hidden sm:block">DRAWN {DRAWN_BY}</div>
        </div>
      </div>
    </div>
  )
}
