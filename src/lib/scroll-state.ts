import type Lenis from 'lenis'

/**
 * Shared scroll state. One module owns the Lenis handle and an "is the page
 * scrolling right now" flag so components (accordion rows, cursor, later the
 * marquee) can react to scrolling without each attaching their own listeners.
 */
let lenis: Lenis | null = null
let scrolling = false
let idleTimer: ReturnType<typeof setTimeout> | undefined

/** Idle gap after the last scroll event before the page counts as settled. */
const SETTLE_MS = 140

export function setLenis(instance: Lenis | null) {
  lenis = instance
}

/** The active Lenis instance, or null under reduced motion / before mount. */
export function getLenis() {
  return lenis
}

export function isScrolling() {
  return scrolling
}

/** Call from a scroll event; clears itself after SETTLE_MS without another call. */
export function markScrolling() {
  scrolling = true
  clearTimeout(idleTimer)
  idleTimer = setTimeout(() => {
    scrolling = false
  }, SETTLE_MS)
}
