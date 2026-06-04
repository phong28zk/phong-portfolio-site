import { useEffect, useRef, useState } from 'react'

/**
 * McLaren-papaya ring cursor that lerps toward the pointer and locks onto
 * interactive elements ([data-cursor], a, button). Renders invisibly until it
 * confirms a fine pointer with motion allowed, so touch/headless never show a
 * stray ring. The native cursor stays as the real affordance otherwise.
 */
export function MagneticCursor() {
  const ringRef = useRef<HTMLDivElement>(null)
  const dotRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(false)

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!fine || reduced) return

    const ring = ringRef.current!
    const dot = dotRef.current!
    const pos = { x: innerWidth / 2, y: innerHeight / 2 }
    const ringPos = { ...pos }
    let hovering = false
    let raf = 0
    let started = false

    const onMove = (e: PointerEvent) => {
      if (!started) {
        started = true
        setActive(true)
        ringPos.x = e.clientX
        ringPos.y = e.clientY
      }
      pos.x = e.clientX
      pos.y = e.clientY
      hovering = Boolean((e.target as HTMLElement)?.closest('a, button, [data-cursor]'))
    }

    const loop = () => {
      ringPos.x += (pos.x - ringPos.x) * 0.18
      ringPos.y += (pos.y - ringPos.y) * 0.18
      const s = hovering ? 1.9 : 1
      ring.style.transform = `translate3d(${ringPos.x}px, ${ringPos.y}px, 0) translate(-50%, -50%) scale(${s})`
      ring.style.opacity = hovering ? '1' : '0.6'
      dot.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%)`
      raf = requestAnimationFrame(loop)
    }

    document.documentElement.style.cursor = 'none'
    window.addEventListener('pointermove', onMove, { passive: true })
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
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
        className="fixed left-0 top-0 h-9 w-9 rounded-full border border-papaya mix-blend-screen"
        style={{ boxShadow: '0 0 18px color-mix(in oklab, var(--color-papaya) 45%, transparent)' }}
      />
      <div ref={dotRef} className="fixed left-0 top-0 h-1.5 w-1.5 rounded-full bg-papaya-hi" />
    </div>
  )
}
