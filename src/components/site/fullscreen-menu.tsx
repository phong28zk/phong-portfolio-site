import { useEffect, useRef } from 'react'
import { Link } from '@tanstack/react-router'
import gsap from 'gsap'
import { driver, navLinks } from '../../content/driver'
import { BrandLogo } from './brand-logo'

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
function RollingLink({ to, label, onClose }: RollingLinkProps) {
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
      data-cursor
      data-line
      activeProps={{ className: 'is-active text-papaya' }}
      // Stylized SBB Papaya (font-signature) for the big words — the face is
      // angular and runs wide, so the clamp tops out lower than the Archivo
      // version and nowrap guards the longest labels ("ON TRACK"/"OFF TRACK")
      // against breaking to two lines (also keeps the char run on one row).
      className="btn-hazard group/link relative block w-fit whitespace-nowrap font-signature text-[clamp(2.25rem,6.5vw,5rem)] uppercase leading-[0.95] tracking-[0.005em] text-ink transition-colors duration-300 ease-out will-change-transform hover:text-papaya"
    >
      {toChars(label).map((char, i) => (
        // Per-char clipping window; the inner holds two stacked copies so the
        // roll swaps top→duplicate without ever showing empty space.
        <span
          // index key is stable: labels are static and never reorder.
          key={i}
          aria-hidden
          // leading-[1.1] gives the tall SBB Papaya caps headroom so the
          // per-char clip never shaves them; the duplicate's top-full offset and
          // the -100% roll both key off THIS same line-height, so they stay
          // exactly paired regardless of the value.
          className="inline-block overflow-hidden align-bottom leading-[1.1]"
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

// Left-panel collage: grayscale stills that tint papaya on hover. Three frames
// in an asymmetric stack so the visual side never reads as a flat photo block.
const collage = [
  { src: '/media/phong-portrait-duotone.webp', alt: 'Portrait, duotone', span: 'row-span-2' },
  { src: '/media/mclaren-car.webp', alt: 'McLaren car', span: '' },
  { src: '/media/phong-portrait-cutout.webp', alt: 'Portrait, cut-out', span: '' },
]

type FullscreenMenuProps = {
  open: boolean
  onClose: () => void
}

/**
 * Full-screen navigation overlay (landonorris.com spirit, McLaren-papaya theme),
 * used on BOTH desktop and mobile. Anthracite panel + faint telemetry grid +
 * papaya top hairline. On open the panel curtains down (clip-path) and the big
 * Archivo links stagger up out of an overflow mask; close reverses it.
 *
 * Robustness lives in the parent <SiteNav>: body-scroll-lock, Escape-to-close,
 * close-on-link-click, and the overlay being fully `invisible` when closed. This
 * component owns only the look + the GSAP entrance/exit choreography, and is the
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

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const q = gsap.utils.selector(root)
    const panel = q('[data-panel]')
    const lines = q('[data-line]') // inner <span> riding inside each mask
    const imgs = q('[data-collage]')
    const corners = q('[data-corner]')

    tlRef.current?.kill()

    // Reduced motion: snap the panel + content to the target state, no slide,
    // no stagger. The parent's `invisible` class still gates pointer/visibility.
    if (reduced) {
      gsap.set(panel, { clipPath: 'inset(0 0 0% 0)' })
      gsap.set([lines, imgs, corners], { yPercent: 0, opacity: 1, scale: 1 })
      return
    }

    if (open) {
      hasOpened.current = true
      // Curtain the panel down top→bottom, then slide the link lines up out of
      // their masks (overlapping the curtain), scale-in the collage, fade corners.
      const tl = gsap.timeline()
      tlRef.current = tl
      // 110 (not 100) so descenders clear the mask edge; lines start their rise
      // ~0.2s into the curtain so the reveal reads as "after the panel arrives".
      tl.set(panel, { clipPath: 'inset(0 0 100% 0)' })
        .set(lines, { yPercent: 110 })
        .set([imgs, corners], { opacity: 0 })
        .to(panel, { clipPath: 'inset(0 0 0% 0)', duration: 0.55, ease: 'power4.out' })
        .to(lines, { yPercent: 0, duration: 0.9, ease: 'expo.out', stagger: 0.08 }, '-=0.35')
        .from(imgs, { scale: 1.08, duration: 0.6, stagger: 0.06, ease: 'power3.out' }, '<')
        .to(imgs, { opacity: 1, duration: 0.5, ease: 'power2.out' }, '<')
        .to(corners, { opacity: 1, duration: 0.35, ease: 'power2.out' }, '-=0.2')
    } else if (hasOpened.current) {
      // Reverse curtain: links slide up out of the masks (opposite direction
      // reads as "leaving"), tighter and ~half the open duration, then the
      // panel rolls away to the top.
      const tl = gsap.timeline()
      tlRef.current = tl
      tl.to(lines, { yPercent: -110, duration: 0.5, ease: 'power4.in', stagger: 0.04 })
        .to([imgs, corners], { opacity: 0, duration: 0.2, ease: 'power2.in' }, '<')
        .to(panel, { clipPath: 'inset(0 0 100% 0)', duration: 0.4, ease: 'power3.in' }, '-=0.25')
    }

    return () => {
      tlRef.current?.kill()
    }
  }, [open])

  return (
    <div
      ref={rootRef}
      aria-hidden={!open}
      className={`fixed inset-0 ${
        open ? 'visible' : 'pointer-events-none invisible'
      }`}
      style={{ zIndex: 'var(--z-overlay)' }}
    >
      {/* Anthracite panel that performs the clip-path curtain reveal. */}
      <div data-panel className="absolute inset-0 flex flex-col overflow-hidden bg-bg">
        {/* faint engineering grid + papaya top hairline */}
        <div
          aria-hidden
          className="bg-telemetry-grid pointer-events-none absolute inset-0 opacity-20 [mask-image:radial-gradient(ellipse_at_top,#000,transparent_78%)]"
        />
        <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-papaya" />

        {/* top bar: wordmark + close */}
        <header data-corner className="relative flex items-center justify-between px-6 py-5 sm:px-10">
          <BrandLogo className="h-6 w-auto sm:h-7" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            data-cursor
            className="font-mono text-[0.72rem] uppercase tracking-[0.2em] text-muted transition-colors hover:text-papaya"
          >
            Close &times;
          </button>
        </header>

        {/* body: split (visual | links) on lg+, links-only centered on mobile */}
        <div className="relative grid flex-1 grid-cols-1 lg:grid-cols-2">
          {/* LEFT — visual collage, lg+ only */}
          <div className="hidden p-6 sm:p-10 lg:block">
            <div className="grid h-full grid-cols-2 grid-rows-2 gap-3">
              {collage.map((img) => (
                <div
                  key={img.src}
                  className={`group clip-chamfer relative overflow-hidden border border-line/60 ${img.span}`}
                >
                  <img
                    data-collage
                    src={img.src}
                    alt={img.alt}
                    loading="lazy"
                    className="h-full w-full object-cover grayscale transition duration-500 ease-out will-change-transform group-hover:grayscale-0 group-hover:scale-[1.04]"
                  />
                  {/* papaya wash that fades up on hover for the tint feel */}
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 bg-papaya/20 opacity-0 mix-blend-overlay transition-opacity duration-500 group-hover:opacity-100"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT — stacked big nav links */}
          <nav className="flex flex-col justify-center gap-1 px-6 sm:px-10 lg:pr-16">
            {menuLinks.map((l) => (
              // overflow-hidden mask; the <Link> slides up out of it on open.
              // Generous vertical padding so the tall, angular SBB Papaya caps
              // (and the yPercent:110 descender clearance) never shear at the edge.
              <span key={l.href} className="block overflow-hidden py-[0.18em]">
                <RollingLink to={l.href} label={l.label} onClose={onClose} />
              </span>
            ))}
          </nav>
        </div>

        {/* footer: business enquiries + socials */}
        <footer
          data-corner
          className="relative flex flex-col gap-3 px-6 py-6 font-mono text-xs uppercase tracking-[0.18em] text-muted sm:flex-row sm:items-end sm:justify-between sm:px-10"
        >
          <span className="flex flex-col gap-1">
            <span className="text-[0.62rem] tracking-[0.28em] text-silver">Business Enquiries</span>
            <a
              href={`mailto:${driver.email}`}
              onClick={onClose}
              data-cursor
              className="text-papaya transition-colors hover:text-papaya-hi [overflow-wrap:anywhere]"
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
