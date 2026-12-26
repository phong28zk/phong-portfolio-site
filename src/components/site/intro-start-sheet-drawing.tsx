import { kit } from '../../content/kit'

/** Registration cross in one corner of the sheet. */
function Cross({ className }: { className: string }) {
  return (
    <span aria-hidden className={`pointer-events-none absolute h-3 w-3 ${className}`}>
      <span className="absolute left-1/2 top-0 h-full w-px bg-line-strong" />
      <span className="absolute left-0 top-1/2 h-px w-full bg-line-strong" />
    </span>
  )
}

/**
 * The static linework of the start sheet: margin frame, registration crosses, dimension lines, the tech stack drawn as
 * connected modules, and the title block. Phones (narrow or short) show only the main tools so nothing leaves the sheet.
 */
export function IntroStartSheetDrawing() {
  return (
    <>
      {/* inner margin frame, registration crosses, dimension lines */}
      <span aria-hidden className="pointer-events-none absolute inset-2 border border-line" />
      <Cross className="left-1 top-1" />
      <Cross className="right-1 top-1" />
      <Cross className="bottom-1 left-1" />
      <Cross className="bottom-1 right-1" />
      <div
        aria-hidden
        className="pointer-events-none absolute left-9 right-6 top-3.5 flex max-sm:left-7 [@media(max-height:500px)]:left-7 [@media(max-height:500px)]:top-2.5 items-center gap-2 font-mono text-[0.5rem] uppercase tracking-[0.14em] text-muted lg:text-[0.6rem] [@media(max-height:500px)]:text-[0.45rem]"
      >
        <span className="h-2 w-px bg-line-strong" />
        <span className="h-px flex-1 bg-line-strong" />
        <span>1240</span>
        <span className="h-px flex-1 bg-line-strong" />
        <span className="h-2 w-px bg-line-strong" />
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-16 left-3.5 top-9 flex max-sm:left-2.5 [@media(max-height:500px)]:left-2.5 [@media(max-height:500px)]:bottom-10 [@media(max-height:500px)]:top-6 flex-col items-center gap-2 font-mono text-[0.5rem] uppercase tracking-[0.14em] text-muted lg:text-[0.6rem] [@media(max-height:500px)]:text-[0.45rem]"
      >
        <span className="h-px w-2 bg-line-strong" />
        <span className="w-px flex-1 bg-line-strong" />
        <span className="[writing-mode:vertical-rl] rotate-180">TECH STACK</span>
        <span className="w-px flex-1 bg-line-strong" />
        <span className="h-px w-2 bg-line-strong" />
      </div>

      {/* the stack as a system diagram: modules joined by hairline connectors */}
      <div className="absolute inset-0 pb-[4.5rem] pl-10 pr-7 pt-10 max-sm:pl-7 max-sm:pr-4 max-sm:pt-8 [@media(max-height:500px)]:pb-11 [@media(max-height:500px)]:pl-7 [@media(max-height:500px)]:pr-4 [@media(max-height:500px)]:pt-6">
        <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          <g stroke="rgba(255,255,255,0.5)" strokeWidth="1" vectorEffect="non-scaling-stroke" fill="none">
            <line x1="50" y1="0" x2="50" y2="100" vectorEffect="non-scaling-stroke" />
            <line x1="0" y1="50" x2="100" y2="50" vectorEffect="non-scaling-stroke" />
          </g>
        </svg>
        <div className="relative grid h-full grid-cols-2 gap-x-6 gap-y-5 opacity-60 max-sm:grid-cols-1 max-sm:gap-y-3 [@media(max-height:500px)]:gap-x-3 [@media(max-height:500px)]:gap-y-2">
          {kit.map((g) => (
            <div
              key={g.group}
              className={`${g.items.some((i) => i.core) ? 'flex' : 'hidden sm:flex [@media(max-height:500px)]:hidden'} min-w-0 flex-col gap-2 border border-dashed border-line-strong bg-bg p-2.5 sm:p-3 lg:gap-3 lg:p-4 [@media(max-height:500px)]:gap-1.5 [@media(max-height:500px)]:p-2`}
            >
              <span className="font-mono text-[0.6rem] uppercase tracking-[0.14em] text-ink lg:text-[0.72rem] [@media(max-height:500px)]:text-[0.55rem]">{g.group}</span>
              <div className="flex flex-wrap content-start gap-1">
                {g.items.map((item) => (
                  <span
                    key={item.name}
                    className={`${item.core ? '' : 'hidden sm:inline-flex [@media(max-height:500px)]:hidden'} items-center gap-1 border px-1.5 py-0.5 font-mono text-[0.55rem] leading-none text-silver sm:text-[0.62rem] lg:px-2 lg:py-1 lg:text-[0.75rem] [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:py-0.5 [@media(max-height:500px)]:text-[0.55rem] ${item.core ? 'border-accent' : 'border-line'}`}
                  >
                    {item.core && <span aria-hidden className="h-1 w-1 bg-accent" />}
                    {item.name}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* title block */}
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-3 right-3 border border-line-strong bg-bg px-2.5 py-1.5 font-mono text-[0.5rem] uppercase leading-[1.6] tracking-[0.12em] text-muted sm:text-[0.55rem] lg:text-[0.65rem] [@media(max-height:500px)]:bottom-2 [@media(max-height:500px)]:right-2 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1 [@media(max-height:500px)]:text-[0.45rem]"
      >
        <div className="text-ink">DWG TNP-28 &middot; TECH STACK</div>
        <div>SCALE 1:1 &middot; REV 2026</div>
        <div className="[@media(max-height:500px)]:hidden">SHEET 0/4</div>
      </div>
    </>
  )
}
