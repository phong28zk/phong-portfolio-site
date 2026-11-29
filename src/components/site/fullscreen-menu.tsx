import { useEffect, useRef, useState } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import gsap from 'gsap'
import { getBlueprintSheet, type BlueprintClusterId } from '../../content/blueprint-sheets'
import { driver, navLinks } from '../../content/driver'
import { BlueprintCluster } from './blueprint-symbols'
import { BlueprintMotifField } from './blueprint-motif-field'
import { BrandLogo } from './brand-logo'

// One left gutter shared by the bar (logo), the link column and the footer
// (email), so all three start on the same x.
const GUTTER = 'px-6 sm:px-10'

const FOCUSABLE = 'a[href], button:not([disabled])'

// Every drafting cluster the right panel can show; all stay mounted for a cheap hover swap.
const PANEL_CLUSTERS: BlueprintClusterId[] = ['home', 'on-track', 'off-track', 'garage', 'contact']

// Home first, then the four telemetry sections. Typed as the same literal-href
// union TanStack's <Link> expects, so route changes stay compile-checked.
const menuLinks = [{ label: 'Home', href: '/' }, ...navLinks] as const

// Each href is a literal route string, so reuse the exact union <Link> wants
// rather than widening to `string` (keeps the to-prop compile-checked).
type MenuHref = (typeof menuLinks)[number]['href']

// Split a label into characters, mapping real spaces to a non-breaking space so
// word gaps survive inside the per-char inline-block run and stay one stagger
// step like every glyph (multi-word labels like "ON TRACK" keep their spacing).
function toChars(label: string): string[] {
  return Array.from(label).map((c) => (c === ' ' ? ' ' : c))
}

type RollingLinkProps = {
  to: MenuHref
  label: string
  onClose: () => void
  /** Hover/focus on the link previews that route's drawing; leaving restores idle. */
  onPreview: (cluster: BlueprintClusterId | null) => void
}

/**
 * One big nav link with the landonorris.com per-character rolling hover: every
 * glyph is a two-layer stack — the visible cap on top and an identical duplicate
 * parked one line below. On pointer-enter each inner rolls UP (top exits, copy
 * arrives) with a left→right stagger so the word cascades; on leave it rolls back.
 *
 * The char structure renders the same on server and client (so it never causes a
 * hydration mismatch) and reads as a flat word at rest. The roll lives on the
 * inner char layers only, so it composes cleanly with the link's own `data-line`
 * open-reveal (which transforms the whole <Link>) and the full-width
 * `.btn-hazard` underline. Reduced motion / coarse pointers simply skip wiring
 * the hover tween — the label stays static, which IS its resting look.
 */
function RollingLink({ to, label, onClose, onPreview }: RollingLinkProps) {
  const linkRef = useRef<HTMLAnchorElement>(null)

  // Wire the hover roll once against the pre-built inners — never re-create DOM
  // per pointer event (that would thrash and reset an in-flight roll). Bail out
  // under reduced motion or coarse pointers so the word just stays put.
  useEffect(() => {
    const el = linkRef.current
    if (!el) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const fine = window.matchMedia('(pointer: fine)').matches
    if (reduced || !fine) return

    const inners = gsap.utils.toArray<HTMLElement>(el.querySelectorAll('[data-roll-inner]'))
    // Lando feel: ~0.4s power3.out, ~0.03s left→right stagger; overwrite so a fast
    // enter→leave flip retargets the same tween instead of stacking conflicts.
    const roll = (yPercent: number) =>
      gsap.to(inners, { yPercent, duration: 0.4, ease: 'power3.out', stagger: 0.03, overwrite: true })

    const enter = () => roll(-100)
    const leave = () => roll(0)
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointerleave', leave)
    return () => {
      el.removeEventListener('pointerenter', enter)
      el.removeEventListener('pointerleave', leave)
      gsap.killTweensOf(inners)
    }
  }, [])

  return (
    <Link
      ref={linkRef}
      to={to}
      onClick={onClose}
      onPointerEnter={() => onPreview(getBlueprintSheet(to).cluster)}
      onFocus={() => onPreview(getBlueprintSheet(to).cluster)}
      onPointerLeave={() => onPreview(null)}
      onBlur={() => onPreview(null)}
      data-cursor
      data-line
      activeProps={{ className: 'is-active text-accent' }}
      // D-DIN Condensed (font-signature) for the big words — nowrap guards the longest labels ("ON TRACK"/"OFF TRACK")
      // against breaking to two lines (also keeps the char run on one row).
      className="btn-hazard group/link relative block w-fit whitespace-nowrap font-signature text-[clamp(2.5rem,6vw,5rem)] uppercase leading-[0.88] tracking-[-0.01em] text-ink transition-colors duration-300 ease-out will-change-transform hover:text-accent"
    >
      {toChars(label).map((char, i) => (
        // Per-char clipping window; the inner holds two stacked copies so the
        // roll swaps top→duplicate without ever showing empty space.
        <span
          // index key is stable: labels are static and never reorder.
          key={i}
          aria-hidden
          // leading-[1] gives the caps headroom so the
          // per-char clip never shaves them; the duplicate's top-full offset and
          // the -100% roll both key off THIS same line-height, so they stay
          // exactly paired regardless of the value.
          className="inline-block overflow-hidden align-bottom leading-[1]"
        >
          <span data-roll-inner className="relative inline-block will-change-transform">
            {char}
            {/* duplicate parked one line below, rolls up into place on hover */}
            <span aria-hidden className="absolute left-0 top-full">
              {char}
            </span>
          </span>
        </span>
      ))}
      {/* Screen-reader label: the per-char spans above are aria-hidden so AT reads
          the clean word once instead of letter-by-letter. */}
      <span className="sr-only">{label}</span>
    </Link>
  )
}

type FullscreenMenuProps = {
  open: boolean
  onClose: () => void
}

/**
 * Full-screen navigation overlay, used on BOTH desktop and mobile. Blueprint
 * paper panel in a bar / body / foot grid with hairline rules; the body is two
 * columns: links on the left (aligned to the logo gutter), the hovered route's
 * drawing on the right (md and up). On open the sheet slides up from the bottom (transform)
 * and its content fades in all at once; close reverses it.
 *
 * Robustness lives in the parent <SiteNav>: body-scroll-lock, Escape-to-close,
 * focus return and close-on-link-click. This component owns the dialog semantics,
 * the Tab focus trap, the look + the GSAP entrance/exit choreography, and is the
 * single source for honouring reduced motion (instant show/hide, no stagger).
 */
export function FullscreenMenu({ open, onClose }: FullscreenMenuProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  // Holds the in-flight timeline so an open→close→open faster than the tween can
  // kill the prior one first — neither the panel nor the links get stranded.
  const tlRef = useRef<gsap.core.Timeline | null>(null)
  // Skip the exit timeline on the initial mount pass (open=false): the overlay is
  // already in its hidden resting state, so there is nothing to animate out yet.
  const hasOpened = useRef(false)
  const closeRef = useRef<HTMLButtonElement>(null)
  // Route whose drawing the right panel shows; null = idle (home / agent loop).
  const [preview, setPreview] = useState<BlueprintClusterId | null>(null)
  // Painted while open and through the close slide; false once the sheet is off-screen.
  const [shown, setShown] = useState(false)
  const pathname = useRouterState({ select: (st) => st.location.pathname })
  const isCurrent = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href))

  // Move focus into the dialog when it opens (SiteNav returns it to the trigger on close).
  useEffect(() => {
    if (!open) return
    setPreview(null)
    closeRef.current?.focus({ preventScroll: true })
  }, [open])

  // Focus trap: Tab and Shift+Tab wrap at the ends instead of reaching the page behind.
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab') return
    const items = Array.from(rootRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const q = gsap.utils.selector(root)
    const panel = q('[data-panel]')
    const lines = q('[data-line]') // inner <span> riding inside each mask
    const corners = q('[data-corner]')

    tlRef.current?.kill()

    // Only transform + opacity are animated (compositor-only), so the slide
    // holds 60 fps. `shown` keeps the dialog painted until the close slide ends.
    const content = [lines, corners]

    if (reduced) {
      gsap.set(panel, { yPercent: 0 })
      gsap.set(content, { yPercent: 0, opacity: 1 })
      setShown(open)
      return
    }

    if (open) {
      hasOpened.current = true
      setShown(true)
      // The sheet slides up from the bottom, then its content appears all at once.
      const tl = gsap.timeline()
      tlRef.current = tl
      tl.set(panel, { yPercent: 100, force3D: true })
        .set(content, { yPercent: 0, opacity: 0 })
        .to(panel, { yPercent: 0, duration: 0.55, ease: 'power3.out' })
        .to(content, { opacity: 1, duration: 0.25, ease: 'power2.out' }, '-=0.12')
    } else if (hasOpened.current) {
      // Close mirrors it: content fades, then the sheet slides back down.
      const tl = gsap.timeline()
      tlRef.current = tl
      tl.to(content, { opacity: 0, duration: 0.15, ease: 'power2.in' })
        .to(panel, { yPercent: 100, duration: 0.45, ease: 'power3.in', force3D: true })
        .call(() => setShown(false))
    }

    return () => {
      tlRef.current?.kill()
    }
  }, [open])

  const panelCluster = preview ?? 'home'

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Site menu"
      aria-hidden={!open}
      onKeyDown={onKeyDown}
      className={`fixed inset-0 ${open ? '' : 'pointer-events-none'} ${shown ? 'visible' : 'invisible'}`}
      style={{ zIndex: 'var(--z-overlay)' }}
    >
      {/* Blueprint paper panel that slides up from the bottom on open. */}
      <div
        data-panel
        className="bg-blueprint-paper absolute inset-0 grid grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden"
      >
        {/* bar: wordmark + close */}
        <header
          data-corner
          className={`flex items-center justify-between border-b border-line py-5 ${GUTTER}`}
        >
          <Link to="/" onClick={onClose} aria-label="TNP28, home" data-cursor>
            <BrandLogo className="h-6 w-auto sm:h-7" />
          </Link>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            data-cursor
            className="font-mono text-[0.72rem] uppercase tracking-[0.2em] text-muted transition-colors hover:text-accent"
          >
            Close &times;
          </button>
        </header>

        {/* body: links left, drafting panel right */}
        <div className="grid min-h-0 md:grid-cols-2">
          <nav
            aria-label="Main"
            className={`flex min-w-0 flex-col justify-center overflow-y-auto py-8 ${GUTTER}`}
          >
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {menuLinks.map((l, i) => (
                <li key={l.href} className="flex items-baseline gap-4">
                  <span
                    data-corner
                    aria-hidden
                    className="w-12 shrink-0 font-mono text-[0.72rem] tracking-[0.12em] text-muted"
                  >
                    {String(i + 1).padStart(2, '0')} /
                  </span>
                  {/* overflow-hidden mask; the <Link> slides up out of it on open.
                      Vertical padding so the caps never shear at the edge. */}
                  <span className="block overflow-hidden py-[0.08em]">
                    <RollingLink to={l.href} label={l.label} onClose={onClose} onPreview={setPreview} />
                  </span>
                  {isCurrent(l.href) && (
                    <span
                      data-corner
                      className="hidden font-mono text-[0.7rem] tracking-[0.08em] text-accent sm:inline"
                    >
                      {'// you are here'}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </nav>

          {/* Drafting panel: the hovered route's symbol cluster. No race car here. */}
          <div
            data-corner
            aria-hidden
            className="bp-static relative hidden border-l border-line md:block"
          >
            {/* All clusters stay mounted (fully drawn via bp-static); hover only
                cross-fades opacity, a compositor-only change, so the swap holds
                60 fps instead of re-mounting an SVG on every hover. */}
            {PANEL_CLUSTERS.map((id) => (
              <div
                key={id}
                className={`absolute inset-0 flex items-center justify-center p-10 transition-opacity duration-200 ease-out will-change-[opacity] ${
                  id === panelCluster ? 'opacity-100' : 'opacity-0'
                }`}
              >
                {/* extra motifs above and below the cluster, same ink tone, upright and tilted */}
                <BlueprintMotifField
                  seed={`menu-${id}`}
                  width={600}
                  height={1000}
                  cols={4}
                  rows={8}
                  skipBand={[380, 620]}
                  fill={0.85}
                  className="absolute inset-0 h-full w-full text-ink/80"
                />
                <BlueprintCluster id={id} className="relative h-auto max-h-full w-full max-w-[34rem] text-ink/80" />
              </div>
            ))}
          </div>
        </div>

        {/* footer: business enquiries + socials */}
        <footer
          data-corner
          className={`flex flex-col gap-3 border-t border-line py-6 font-mono text-xs uppercase tracking-[0.18em] text-muted sm:flex-row sm:items-end sm:justify-between ${GUTTER}`}
        >
          <span className="flex flex-col gap-1">
            <span className="text-[0.62rem] tracking-[0.28em] text-silver">Business Enquiries</span>
            <a
              href={`mailto:${driver.email}`}
              onClick={onClose}
              data-cursor
              className="text-accent transition-colors hover:text-accent-hi [overflow-wrap:anywhere]"
            >
              {driver.email}
            </a>
          </span>
          <span className="flex items-center gap-5">
            <a
              href={`https://${driver.github}`}
              target="_blank"
              rel="noreferrer"
              onClick={onClose}
              data-cursor
              className="transition-colors hover:text-ink"
            >
              GitHub
            </a>
            <a
              href={`https://${driver.linkedin}`}
              target="_blank"
              rel="noreferrer"
              onClick={onClose}
              data-cursor
              className="transition-colors hover:text-ink"
            >
              LinkedIn
            </a>
          </span>
        </footer>
      </div>
    </div>
  )
}
