import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'

/**
 * Racing-number cursor: the No. 28 in the slanted Red Bull sticker style (red digits, white border)
 * that eases toward the pointer and swells over
 * interactive elements ([data-cursor], a, button). Renders invisibly until it
 * confirms a fine pointer with motion allowed, so touch/headless never show a
 * stray badge. The native cursor stays as the real affordance otherwise.
 *
 * No loop of its own: position follows through gsap.quickTo (driven by the
 * shared GSAP ticker, idle when the pointer is still) and the hover / logo
 * state is tweened only when it actually changes. The brand-chip picture is
 * written straight to the <img>, so no React render happens in the pointer path.
 */
export function MagneticCursor() {
  const numberRef = useRef<HTMLDivElement>(null)
  const logoRef = useRef<HTMLDivElement>(null)
  const logoImgRef = useRef<HTMLImageElement>(null)
  const [active, setActive] = useState(false)

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!fine || reduced) return

    const number = numberRef.current!
    const logo = logoRef.current!
    const logoImg = logoImgRef.current!

    const centre = { x: innerWidth / 2, y: innerHeight / 2 }
    gsap.set([number, logo], { xPercent: -50, yPercent: -50, ...centre })
    gsap.set(number, { opacity: 1, scale: 1 })
    gsap.set(logo, { opacity: 0, scale: 0.4 })

    const follow = { duration: 0.3, ease: 'power3.out' }
    const numberX = gsap.quickTo(number, 'x', follow)
    const numberY = gsap.quickTo(number, 'y', follow)
    const logoX = gsap.quickTo(logo, 'x', follow)
    const logoY = gsap.quickTo(logo, 'y', follow)

    let hovering = false
    let onLogo = false
    let started = false
    // Holds the last hovered company logo so the chip keeps its image while it
    // fades out; only replaced when a new logo zone is entered.
    let currentSrc = ''

    // Over a logo zone the number recedes so the brand chip reads cleanly.
    const applyState = () => {
      gsap.to(number, {
        scale: onLogo ? 0.8 : hovering ? 1.5 : 1,
        opacity: onLogo ? 0.2 : 1,
        duration: 0.25,
        ease: 'power2.out',
        overwrite: 'auto',
      })
      gsap.to(logo, { opacity: onLogo ? 1 : 0, scale: onLogo ? 1 : 0.4, duration: 0.2, overwrite: 'auto' })
    }

    const onMove = (e: PointerEvent) => {
      if (!started) {
        started = true
        setActive(true)
        gsap.set([number, logo], { x: e.clientX, y: e.clientY })
      } else {
        numberX(e.clientX)
        numberY(e.clientY)
        logoX(e.clientX)
        logoY(e.clientY)
      }

      const target = e.target as HTMLElement | null
      const nextHovering = Boolean(target?.closest('a, button, [data-cursor]'))
      const src = target?.closest('[data-cursor-logo]')?.getAttribute('data-cursor-logo') ?? ''
      const nextOnLogo = Boolean(src)
      if (src && src !== currentSrc) {
        currentSrc = src
        logoImg.src = src
      }
      if (nextHovering !== hovering || nextOnLogo !== onLogo) {
        hovering = nextHovering
        onLogo = nextOnLogo
        applyState()
      }
    }

    document.documentElement.style.cursor = 'none'
    window.addEventListener('pointermove', onMove, { passive: true })

    return () => {
      window.removeEventListener('pointermove', onMove)
      gsap.killTweensOf([number, logo])
      document.documentElement.style.cursor = ''
    }
  }, [])

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 transition-opacity duration-300"
      style={{ zIndex: 'var(--z-cursor)', opacity: active ? 1 : 0 }}
    >
      {/* No. 28 sticker: each digit is a thick stroke drawn twice, a wide white one under the red one for the
          border, then skewed into the slanted racing-number style. */}
      <div ref={numberRef} className="fixed left-0 top-0 h-9 w-[58px] drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)]">
        <svg viewBox="0 0 80 52" className="h-full w-full overflow-visible" fill="none" strokeLinecap="butt">
          <g transform="translate(10 0) skewX(-12)">
            {[
              { stroke: '#fff', width: 11.5, join: 'round' as const },
              { stroke: 'var(--color-rb-red)', width: 6.5, join: 'miter' as const },
            ].map(({ stroke, width, join }) => (
              <g key={stroke} stroke={stroke} strokeWidth={width} strokeLinejoin={join}>
                <path d="M8 10H28V26H8V42H30" />
                <path d="M44 10H64V42H44Z M44 26H64" />
              </g>
            ))}
          </g>
        </svg>
      </div>
      {/* Brand chip: a light, padded backdrop so logos with any background read
          well, ringed in accent to stay on-system. Always rendered and toggled
          through scale/opacity so the swap stays GPU-cheap and layout-stable. */}
      <div
        ref={logoRef}
        className="fixed left-0 top-0 flex h-16 w-16 items-center justify-center rounded-md border border-accent bg-ink p-2"
        style={{ boxShadow: '0 0 24px color-mix(in oklab, var(--color-accent) 35%, transparent)' }}
      >
        <img ref={logoImgRef} alt="" className="h-full w-full object-contain" />
      </div>
    </div>
  )
}
