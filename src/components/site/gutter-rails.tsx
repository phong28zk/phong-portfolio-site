/**
 * Technical gutter treatment: a faint diagonal pit-garage hatch in the empty
 * left/right margins beyond the content column, with vertical hairline rails at
 * the column edges. Industrial / F1 instrument-panel feel. Only shown from the
 * `xl` breakpoint up, where the viewport is wider than the content (max-w-7xl)
 * and real gutters exist. Purely decorative — fixed, behind interactive content,
 * never intercepts input. Own composited layer with strict containment so page
 * scrolling and content reflow never repaint it.
 */
export function GutterRails() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[1] hidden justify-center will-change-transform [contain:strict] xl:flex"
    >
      <div className="relative h-full w-full max-w-7xl">
        {/* hatched gutters, flanking the content column */}
        <span className="gutter-hatch absolute right-full top-0 h-full w-[50vw]" />
        <span className="gutter-hatch absolute left-full top-0 h-full w-[50vw]" />
        {/* vertical rails at the content edges */}
        <span className="absolute inset-y-0 left-0 w-px bg-line/55" />
        <span className="absolute inset-y-0 right-0 w-px bg-line/55" />
      </div>
    </div>
  )
}
