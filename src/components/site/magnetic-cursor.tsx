import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'

/**
 * McLaren-papaya ring cursor that eases toward the pointer and locks onto
 * interactive elements ([data-cursor], a, button). Renders invisibly until it
 * confirms a fine pointer with motion allowed, so touch/headless never show a
 * stray ring. The native cursor stays as the real affordance otherwise.
 *
 * No loop of its own: position follows through gsap.quickTo (driven by the
 * shared GSAP ticker, idle when the pointer is still) and the hover / logo
 * state is tweened only when it actually changes. The brand-chip picture is
 * written straight to the <img>, so no React render happens in the pointer path.
 */
export function MagneticCursor() {
  const ringRef = useRef<HTMLDivElement>(null)
  const dotRef = useRef<HTMLDivElement>(null)
  const logoRef = useRef<HTMLDivElement>(null)
  const logoImgRef = useRef<HTMLImageElement>(null)
  const [active, setActive] = useState(false)

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!fine || reduced) return

    const ring = ringRef.current!
    const dot = dotRef.current!
    const logo = logoRef.current!
    const logoImg = logoImgRef.current!

    const centre = { x: innerWidth / 2, y: innerHeight / 2 }
    gsap.set([ring, dot, logo], { xPercent: -50, yPercent: -50, ...centre })
    gsap.set(ring, { opacity: 0.6, scale: 1 })
    gsap.set(logo, { opacity: 0, scale: 0.4 })

    const follow = { duration: 0.45, ease: 'power3.out' }
    const ringX = gsap.quickTo(ring, 'x', follow)
    const ringY = gsap.quickTo(ring, 'y', follow)
    const logoX = gsap.quickTo(logo, 'x', follow)
    const logoY = gsap.quickTo(logo, 'y', follow)
    const dotX = gsap.quickSetter(dot, 'x', 'px')
    const dotY = gsap.quickSetter(dot, 'y', 'px')

    let hovering = false
    let onLogo = false
    let started = false
    // Holds the last hovered company logo so the chip keeps its image while it
    // fades out; only replaced when a new logo zone is entered.
    let currentSrc = ''

    // Over a logo zone the ring and dot recede so the brand chip reads cleanly.
    const applyState = () => {
      gsap.to(ring, {
        scale: onLogo ? 1 : hovering ? 1.9 : 1,
        opacity: onLogo ? 0.25 : hovering ? 1 : 0.6,
        duration: 0.25,
        ease: 'power2.out',
        overwrite: 'auto',
      })
      gsap.to(dot, { opacity: onLogo ? 0 : 1, duration: 0.2, overwrite: 'auto' })
      gsap.to(logo, { opacity: onLogo ? 1 : 0, scale: onLogo ? 1 : 0.4, duration: 0.2, overwrite: 'auto' })
    }

    const onMove = (e: PointerEvent) => {
      if (!started) {
        started = true
        setActive(true)
        gsap.set([ring, logo], { x: e.clientX, y: e.clientY })
      } else {
        ringX(e.clientX)
        ringY(e.clientY)
        logoX(e.clientX)
        logoY(e.clientY)
      }
      dotX(e.clientX)
      dotY(e.clientY)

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
      gsap.killTweensOf([ring, dot, logo])
      document.documentElement.style.cursor = ''
    }
  }, [])

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 transition-opacity duration-300"
      style={{ zIndex: 'var(--z-cursor)', opacity: active ? 1 : 0 }}
    >
      <div
        ref={ringRef}
        className="fixed left-0 top-0 h-9 w-9 rounded-full border border-papaya"
        style={{ boxShadow: '0 0 18px color-mix(in oklab, var(--color-papaya) 45%, transparent)' }}
      />
      <div ref={dotRef} className="fixed left-0 top-0 h-1.5 w-1.5 rounded-full bg-papaya-hi" />
      {/* Brand chip: a light, padded backdrop so logos with any background read
          well, ringed in papaya to stay on-system. Always rendered and toggled
          through scale/opacity so the swap stays GPU-cheap and layout-stable. */}
      <div
        ref={logoRef}
        className="fixed left-0 top-0 flex h-16 w-16 items-center justify-center rounded-md border border-papaya bg-ink p-2"
        style={{ boxShadow: '0 0 24px color-mix(in oklab, var(--color-papaya) 35%, transparent)' }}
      >
        <img ref={logoImgRef} alt="" className="h-full w-full object-contain" />
      </div>
    </div>
  )
}
