import { useLayoutEffect, type RefObject } from 'react'
import gsap from 'gsap'

/**
 * Reveals [data-reveal] descendants as they scroll into view.
 *
 * Content is visible by default (SSR / no-JS safe). After hydration, and before
 * the first paint, only the blocks that start below the fold are hidden; the
 * observer fires 15% of a screen before they enter, so the entrance is already
 * running when the block arrives and nothing visible ever snaps to hidden.
 * Blocks already on screen at mount are never touched. No-op under reduced motion.
 */
export function useScrollReveal(scopeRef: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const scope = scopeRef.current
    if (!scope) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const fold = window.innerHeight * 0.95
    const pending = Array.from(scope.querySelectorAll<HTMLElement>('[data-reveal]')).filter(
      (el) => el.getBoundingClientRect().top > fold,
    )
    if (pending.length === 0) return

    gsap.set(pending, { y: 28, autoAlpha: 0 })

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          io.unobserve(entry.target)
          gsap.to(entry.target, {
            y: 0,
            autoAlpha: 1,
            duration: 0.7,
            ease: 'power3.out',
            force3D: true,
            overwrite: true,
            clearProps: 'transform,opacity,visibility',
          })
        }
      },
      { rootMargin: '0px 0px 15% 0px', threshold: 0 },
    )
    pending.forEach((el) => io.observe(el))

    return () => {
      io.disconnect()
      gsap.killTweensOf(pending)
      gsap.set(pending, { clearProps: 'transform,opacity,visibility' })
    }
  }, [scopeRef])
}
