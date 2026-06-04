import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { useReducedMotion } from '../../lib/use-reduced-motion'

type Props = {
  value: number
  prefix?: string
  suffix?: string
  /** seconds before the count begins, for staggering across the bar */
  delay?: number
}

/** Telemetry-style count-up. Renders the final value immediately under reduced motion. */
export function CountUp({ value, prefix = '', suffix = '', delay = 0 }: Props) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const render = (n: number) => {
      el.textContent = `${prefix}${Math.round(n)}${suffix}`
    }
    if (reduced) {
      render(value)
      return
    }
    const counter = { n: 0 }
    render(0)
    const tween = gsap.to(counter, {
      n: value,
      duration: 1.4,
      delay: delay + 0.25,
      ease: 'power3.out',
      onUpdate: () => render(counter.n),
    })
    return () => {
      tween.kill()
    }
  }, [value, prefix, suffix, delay, reduced])

  return (
    <span ref={ref} aria-label={`${prefix}${value}${suffix}`}>
      {prefix}
      {value}
      {suffix}
    </span>
  )
}
