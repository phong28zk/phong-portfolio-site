import { useEffect } from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import { useReducedMotion } from '../../lib/use-reduced-motion'
import { markScrolling, setLenis } from '../../lib/scroll-state'

/**
 * Site-wide momentum scrolling. Disabled under reduced motion (native scroll
 * stays fully functional, so nothing is gated behind the library).
 *
 * Lenis is driven by GSAP's ticker so scrolling and every tween share one
 * clock and one rAF per frame, and lag smoothing is off so a slow frame never
 * makes tweens jump forward in time.
 */
export function SmoothScroll({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion()

  // Native scroll events fire for both Lenis and plain scrolling, so a single
  // listener keeps the shared "is scrolling" flag right in either mode.
  useEffect(() => {
    window.addEventListener('scroll', markScrolling, { passive: true })
    return () => window.removeEventListener('scroll', markScrolling)
  }, [])

  useEffect(() => {
    if (reduced) return
    const lenis = new Lenis({
      duration: 1.1,
      easing: (t) => 1 - Math.pow(1 - t, 4), // out-quart
      smoothWheel: true,
      autoRaf: false,
    })
    setLenis(lenis)

    const tick = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)

    return () => {
      gsap.ticker.remove(tick)
      gsap.ticker.lagSmoothing(500, 33) // GSAP defaults
      setLenis(null)
      lenis.destroy()
    }
  }, [reduced])

  return <>{children}</>
}
