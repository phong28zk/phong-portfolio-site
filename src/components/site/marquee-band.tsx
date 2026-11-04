import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { getLenis } from '../../lib/scroll-state'
import { useReducedMotion } from '../../lib/use-reduced-motion'

const WORDS = ['TNP28', 'Frontend', 'Forward Deployed AI', 'No.28']
/** Seconds for one full run to pass at idle; scrolling speeds this up. */
const IDLE_SECONDS = 70
/** How much each unit of Lenis velocity adds to the speed, and the most it can add. */
const VELOCITY_GAIN = 0.12
const MAX_BOOST = 7

interface MarqueeBandProps {
  /** `solid` is gold type, `outline` is a gold hairline outline. */
  variant?: 'solid' | 'outline'
  /** 1 runs right to left, -1 left to right. */
  direction?: 1 | -1
  words?: string[]
}

/**
 * Oversized running type between sections. Decorative (hidden from assistive tech). Moves on its own at a slow idle
 * and speeds up with the page's scroll velocity, then settles back; static under reduced motion, paused off screen.
 */
export function MarqueeBand({ variant = 'solid', direction = 1, words = WORDS }: MarqueeBandProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    const root = rootRef.current
    const track = trackRef.current
    if (reduced || !root || !track) return

    // Two identical runs side by side: sliding by exactly half the track loops without a seam.
    const tween = gsap.fromTo(
      track,
      { xPercent: direction === 1 ? 0 : -50 },
      { xPercent: direction === 1 ? -50 : 0, duration: IDLE_SECONDS, ease: 'none', repeat: -1 },
    )

    let speed = 1
    const tick = () => {
      const velocity = Math.abs(getLenis()?.velocity ?? 0)
      const target = 1 + Math.min(velocity * VELOCITY_GAIN, MAX_BOOST)
      speed += (target - speed) * 0.08
      tween.timeScale(speed)
    }
    gsap.ticker.add(tick)

    const observer = new IntersectionObserver(([entry]) => tween.paused(!entry.isIntersecting), { rootMargin: '10% 0px' })
    observer.observe(root)

    return () => {
      observer.disconnect()
      gsap.ticker.remove(tick)
      tween.kill()
      gsap.set(track, { clearProps: 'transform' })
    }
  }, [reduced, direction])

  const textClass = variant === 'outline' ? 'text-stroke' : 'text-accent'

  return (
    <div ref={rootRef} aria-hidden className="select-none overflow-hidden py-2">
      <div ref={trackRef} className={`flex w-max will-change-transform font-signature text-[clamp(3rem,9vw,7.5rem)] uppercase leading-none tracking-[0.02em] ${textClass}`}>
        {[0, 1].map((run) => (
          <div key={run} className="flex shrink-0 items-center whitespace-nowrap">
            {words.map((word) => (
              <span key={word} className="flex items-center">
                <span className="py-[0.12em]">{word}</span>
                <span className="mx-[0.45em] inline-block h-[0.22em] w-[0.22em] rotate-45 bg-rb-red" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
