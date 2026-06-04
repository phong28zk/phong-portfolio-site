import { useEffect } from 'react'
import Lenis from 'lenis'
import { useReducedMotion } from '../../lib/use-reduced-motion'

/**
 * Site-wide momentum scrolling. Disabled under reduced motion (native scroll
 * stays fully functional, so nothing is gated behind the library).
 */
export function SmoothScroll({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion()

  useEffect(() => {
    if (reduced) return
    const lenis = new Lenis({
      duration: 1.1,
      easing: (t) => 1 - Math.pow(1 - t, 4), // out-quart
      smoothWheel: true,
    })

    let raf = 0
    const loop = (time: number) => {
      lenis.raf(time)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      lenis.destroy()
    }
  }, [reduced])

  return <>{children}</>
}
