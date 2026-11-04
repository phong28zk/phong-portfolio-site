import { useRef, useState } from 'react'
import { projects } from '../../content/projects'
import { isScrolling } from '../../lib/scroll-state'
import { ProjectVisual } from '../visuals/project-visual'

/**
 * Featured-products table: each product reveals detail on hover (desktop) or
 * tap (touch). One open at a time; the first is open by default.
 *
 * Hover opens a row only on real mouse movement and never while the page is
 * scrolling: rows gliding under a parked cursor must not flip open and change
 * the list height mid-scroll.
 */
export function RaceResults() {
  const [active, setActive] = useState<string>(projects[0].id)
  const lastPointer = useRef({ x: -1, y: -1 })

  const openOnRealHover = (e: React.PointerEvent, id: string) => {
    if (e.pointerType !== 'mouse') return
    // Chrome replays a synthetic move at the old position after a scroll ends;
    // only a changed position counts as the user actually moving the mouse.
    const moved = e.clientX !== lastPointer.current.x || e.clientY !== lastPointer.current.y
    lastPointer.current = { x: e.clientX, y: e.clientY }
    if (!moved || isScrolling()) return
    setActive((current) => (current === id ? current : id))
  }

  return (
    <ul data-reveal className="border-t border-line/70">
      {projects.map((p) => {
        const open = active === p.id
        return (
          <li key={p.id} className="border-b border-line/70 [contain:layout_paint]">
            <button
              type="button"
              data-cursor
              aria-expanded={open}
              onPointerMove={(e) => openOnRealHover(e, p.id)}
              onClick={() => setActive(open ? '' : p.id)}
              onFocus={() => setActive(p.id)}
              className="group grid w-full grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 py-6 text-left lg:grid-cols-[3rem_minmax(0,1fr)_minmax(13rem,17rem)_12rem] xl:grid-cols-[3rem_minmax(0,1fr)_18rem_12rem]"
            >
              <span className="font-mono text-xs text-accent">{p.code}</span>
              <span className="font-display text-xl font-bold uppercase tracking-normal text-ink transition-colors duration-200 group-hover:text-accent sm:text-2xl">
                {p.name}
              </span>
              <span className="hidden font-mono text-[0.68rem] uppercase tracking-[0.12em] text-muted lg:block">
                {p.role}
              </span>
              <span className="col-start-2 whitespace-nowrap font-mono text-xs text-muted lg:col-start-auto lg:text-right">{p.year}</span>
            </button>

            <div className={`grid transition-[grid-template-rows] duration-500 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
              <div className="overflow-hidden">
                <div className="grid gap-8 pb-8 md:grid-cols-[1.6fr_1fr]">
                  <ul className="space-y-3">
                    {p.bullets.map((b) => (
                      <li key={b} className="flex gap-3 text-muted">
                        <span aria-hidden className="mt-2.5 h-1 w-3 shrink-0 bg-accent" />
                        <span className="leading-relaxed">{b}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-col gap-5">
                    <div>
                      <p className="font-mono text-[0.62rem] uppercase tracking-[0.24em] text-silver">Outcome</p>
                      <p className="mt-1 font-mono text-sm text-accent">{p.outcome}</p>
                    </div>
                    <div>
                      <p className="font-mono text-[0.62rem] uppercase tracking-[0.24em] text-silver">Stack</p>
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {p.stack.map((s) => (
                          <li key={s} className="border border-line px-2.5 py-1 font-mono text-[0.68rem] text-muted">
                            {s}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
                {p.visual && open && <ProjectVisual id={p.visual} />}
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
