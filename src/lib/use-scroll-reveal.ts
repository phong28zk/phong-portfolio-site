import { useEffect, type RefObject } from 'react'
import gsap from 'gsap'

/**
 * Reveals [data-reveal] descendants as they scroll into view. Content is visible
 * by default (SSR / no-JS safe); the entrance is applied at intersection time, so
 * nothing is gated behind a class transition. No-op under reduced motion.
 */
export function useScrollReveal(scopeRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const scope = scopeRef.current
    if (!scope) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const els = scope.querySelectorAll<HTMLElement>('[data-reveal]')
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          gsap.from(entry.target, { y: 28, autoAlpha: 0, duration: 0.7, ease: 'power3.out' })
          io.unobserve(entry.target)
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.12 },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [scopeRef])
}
