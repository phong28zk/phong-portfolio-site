import { useEffect, useRef } from 'react'
import gsap from 'gsap'

/** A phone held upright: touch input, portrait, narrower than a tablet. */
const PHONE_PORTRAIT = '(pointer: coarse) and (orientation: portrait) and (max-width: 767px)'

export function isPhonePortrait() {
  return window.matchMedia(PHONE_PORTRAIT).matches
}

/**
 * First screen of the intro on an upright phone: a drafted phone turning on its side, asking for landscape. It is done
 * as soon as the phone is turned, or when the visitor chooses to stay in portrait (rotation lock, preference).
 */
export function IntroRotatePrompt({ onDone }: { onDone: () => void }) {
  const phoneRef = useRef<SVGGElement>(null)
  const doneRef = useRef(false)
  // The latest callback, so the mount-only orientation listener never calls a stale one.
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone

  const done = () => {
    if (doneRef.current) return
    doneRef.current = true
    onDoneRef.current()
  }

  useEffect(() => {
    const landscape = window.matchMedia('(orientation: landscape)')
    const onChange = () => {
      if (landscape.matches) done()
    }
    landscape.addEventListener('change', onChange)
    // the phone may already have been turned before the listener was attached
    onChange()

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const ctx = gsap.context(() => {
      const phone = phoneRef.current
      if (reduced) {
        // no loop: draw the phone already on its side
        gsap.set(phone, { rotation: 90, svgOrigin: '100 100' })
        return
      }
      gsap
        .timeline({ repeat: -1 })
        .fromTo(
          phone,
          { rotation: 0, svgOrigin: '100 100' },
          { rotation: 90, svgOrigin: '100 100', duration: 0.8, ease: 'power2.inOut' },
          0.3,
        )
        .to(phone, { rotation: 0, svgOrigin: '100 100', duration: 0.8, ease: 'power2.inOut' }, '+=0.7')
    })

    return () => {
      landscape.removeEventListener('change', onChange)
      ctx.revert()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- done only reads refs, so the mount-time one is always current
  }, [])

  return (
    <div
      className="absolute inset-0 z-[5] flex cursor-default flex-col items-center justify-center gap-4 px-6 text-center"
      // The intro root skips the whole intro on click; nothing on this screen should.
      onClick={(e) => e.stopPropagation()}
    >
      <svg aria-hidden viewBox="0 0 200 200" className="h-52 w-52" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="1">
        <g ref={phoneRef}>
          <rect x="70" y="36" width="60" height="128" rx="10" />
          <rect x="74" y="48" width="52" height="104" rx="2" stroke="rgba(255,255,255,0.4)" />
          <rect x="90" y="40.5" width="20" height="3" rx="1.5" />
          <line x1="90" y1="158" x2="110" y2="158" />
        </g>
        {/* the turn: an arc clear of the phone's corners, with its arrow head */}
        <path d="M127.4 24.8A80 80 0 0 1 178.8 86.1" stroke="var(--color-accent)" strokeWidth="1.5" />
        <path d="M173 79.5L178.8 86.1L183.6 78.6" stroke="var(--color-accent)" strokeWidth="1.5" />
        {/* dimension line */}
        <path d="M70 176v10M130 176v10M70 181h60" stroke="rgba(255,255,255,0.5)" />
        <text x="100" y="195" textAnchor="middle" stroke="none" fill="var(--color-muted)" className="font-mono" fontSize="8" letterSpacing="1">
          75 x 160
        </text>
      </svg>
      <span className="font-signature text-[2rem] uppercase leading-none text-ink">Rotate to landscape</span>
      <span className="font-mono text-[0.6rem] uppercase leading-relaxed tracking-[0.14em] text-muted">
        the race runs sideways &middot; best in landscape
      </span>
      <button
        type="button"
        onClick={done}
        className="min-h-11 cursor-pointer px-3 font-mono text-[0.7rem] tracking-[0.08em] text-silver underline underline-offset-4"
      >
        continue in portrait &rarr;
      </button>
    </div>
  )
}
