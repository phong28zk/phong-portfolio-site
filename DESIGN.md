# Design

> Seed design system for the Tran Nam Phong "No. 28 / Frontend Developer | Forward Deployed AI Engineer" portfolio.
> Identity: **McLaren MCL40-inspired** (McLaren papaya orange on anthracite black, silver trim). Structure: **developer portfolio with motorsport-grade precision**.
> Re-run `/impeccable document` once real tokens ship in code to capture the as-built system.

## Visual Theme

A drenched anthracite technical workspace lit by a single signature color: **McLaren papaya orange**. The surface is dark almost everywhere; papaya is the energy, silver is the trim, off-white is the voice. It should feel like a telemetry HUD: machined, aerodynamic, instrument-grade. Confidence comes from contrast and precision, not from decoration.

One recurring number anchors the brand: **28** (from `phong28zk`). It appears as a livery mark, a section index, and the loader glyph. The developer title is **"FRONTEND DEVELOPER | FORWARD DEPLOYED AI ENGINEER"**.

Theme is **committed dark** (one drenched dark world) with a single optional **pit-light** section (cool silver, never cream) for contrast on the `OFF TRACK` / human side.

## Color Palette

OKLCH is the source format; hex in comments is the visual target. Papaya is **accent + large type only**, never small body copy.

```css
:root {
  /* base surfaces — anthracite black, faint cool tint, NOT green/warm */
  --bg:         oklch(0.15 0.004 255);  /* #0C0E12  page background */
  --bg-2:       oklch(0.185 0.005 255); /* #14161B  carbon panel */
  --surface:    oklch(0.23 0.007 255);  /* #1B1E25  raised surface / cards (use sparingly) */
  --line:       oklch(0.32 0.008 255);  /* #2B2F38  hairline, grid, table rules */

  /* ink */
  --ink:        oklch(0.97 0.002 255);  /* #F4F5F6  primary text */
  --muted:      oklch(0.74 0.006 255);  /* #A8ABB2  grey secondary text */
  --silver:     oklch(0.83 0.005 255);  /* #C7C9CE  chrome trim, dividers, captions */

  /* signature — McLaren papaya */
  --papaya:     oklch(0.75 0.190 50);   /* #FF8000  brand accent */
  --papaya-hi:  oklch(0.82 0.165 58);   /* #FFA64D  hover / glow / focus */
  --papaya-dim: oklch(0.56 0.120 50);   /* #A85D1A  muted papaya, inactive, underlays */

  /* pit-light section (cool silver — explicitly NOT cream/beige) */
  --pit:        oklch(0.94 0.003 255);  /* #ECEDF0  light surface */
  --ink-on-pit: oklch(0.18 0.006 255);  /* #14171D  text on light */
}
```

**Contrast (verified targets):** `--ink` on `--bg` ≈ 17:1. `--muted` on `--bg` ≈ 7:1. `--papaya` on `--bg` ≈ 8:1 (safe for large/accent, fine as a link). `--ink-on-pit` on `--pit` ≈ 14:1. Placeholder text uses `--muted`, never lighter.

**Color strategy:** Committed / Drenched. Papaya carries the brand; do not hedge it with a second accent (no extra blue/cyan). One color, everywhere it counts.

## Typography

Three families plus one signature display face, each off the reflex-reject list.

- **Signature — `SBB Papaya`.** The oversized statement face: the `TRAN NAM PHONG` hero name, the page section words (`ON TRACK`, `OFF TRACK`, `GARAGE`) and the `28` transition glyph. Stylized and angular — reserved for short, large words only; never long phrases or body, where legibility suffers. Single weight; scale carries the weight. Tracking `+0.01em` to `+0.02em`.
- **Display — `Archivo` (variable, Expanded + Black 800–900).** Structural uppercase: nav wordmark, on-page section headings (`FEATURED PRODUCTS`, `EXPERIENCE`, `HALL OF FAME`), the footer sign-off (`ALWAYS PUSHING.`) and `THE DEVELOPER`. Wide, machined, signage-grade. Tracking `-0.02em` to `-0.03em`.
- **Body / UI — `Mona Sans` (variable, 400–700).** Paragraphs, labels, nav, buttons. Technical neutral grotesque (GitHub's type — thematically right for a developer, distinct from Inter/DM/Plus Jakarta).
- **Mono / telemetry — `Geist Mono` (400–600).** Stat readouts, timestamps, data labels, dates, counts and compact UI codes. This is the HUD voice.

**Scale:** fluid `clamp()`, ratio ~1.3.
- Hero name: SBB Papaya at `clamp(2.9rem, 8.4vw, 6.4rem)`; page titles at `clamp(3rem, 12vw, 6rem)`; the `28` transition glyph at `clamp(7rem, 24vw, 16rem)`.
- Section title: `clamp(2rem, 6vw, 4.5rem)`.
- Body: `1rem`–`1.125rem`, line-height `1.6`, max line length `68ch`.
- `text-wrap: balance` on h1–h3; `text-wrap: pretty` on prose.

No tracked uppercase eyebrow over every section. Section identity comes from the big Archivo title + a single compact index code (e.g. `P01 / FEATURED PRODUCTS`) used as deliberate brand grammar, not reflex scaffolding.

## Layout

- 12-column fluid grid, `clamp()` gutters that breathe on large viewports. Vary rhythm: tight stat clusters, generous section separations.
- Full-bleed alternating: dark sections dominate; the single `--pit` light section creates one contrast beat on `OFF TRACK`.
- Asymmetry is allowed and encouraged for the hero and the timeline.
- Cards are not the default. Use the `Featured Products` table and the `HALL OF FAME` grid as the primary affordances; only fall to a card where it is genuinely the best fit. Never nest cards.
- Semantic z-index scale: `--z-base:0; --z-grid:1; --z-cursor:5; --z-sticky:10; --z-nav:20; --z-overlay:30; --z-loader:40;` — no magic 999s.

## Motion

High energy, engineering discipline. Library stack: **Lenis** (smooth scroll) + **GSAP/ScrollTrigger** (reveals, pins, count-ups). Ease with `expo`/`quart` out curves; no bounce, no elastic.

- **Page transitions — "PIT STOP":** an anthracite curtain sweeps up into a pit-stop beat — a `PIT STOP` header + live stopwatch counts to a 2.0–2.5s stop time; the cut-out **McLaren MCL40** dives into the box (top-right) over the **No.28** (Papaya orange, lower z-layer, rising from below), holds for the stop, then launches out nose-first to bottom-left with a **papaya smoke burst**; the clock freezes and **`PERFECT PITSTOP`** flashes before the curtain reveals the page. Motion blur + diagonal speed lines throughout. Car is small enough that the 28 reads behind it.
- **Magnetic custom cursor:** a papaya ring/dot that scales and pulls toward interactive elements. Hover over large type = subtle magnetic letter pull.
- **Telemetry counters:** career stats count up on scroll-into-view (`2`, `4`, `$20M`, `45+`).
- **Product rows hover:** table rows reveal product detail on hover/tap with a teal row highlight.
- **Reduced motion:** every one of the above has a `prefers-reduced-motion: reduce` fallback — instant reveals, native scroll, no cursor takeover, counters render final value.

## Components

- **Global nav:** `TRAN NAM PHONG` / `28` monogram left; `ON TRACK · OFF TRACK · GARAGE · CONTACT` right (full-screen teal overlay menu on mobile). Sticky, slim.
- **Typography hero:** name, role, availability, location and team badge as the first-viewport signal.
- **Telemetry stat bar:** Geist Mono count-up figures with silver labels.
- **`Featured Products` table:** projects as compact product rows (code, project, stack, outcome, year) with hover-reveal detail.
- **`HALL OF FAME` grid:** the GARAGE — tech stack as a grid of "kit" tiles (Frontend, State/Forms, Platform/Web3, Tooling/Agents), teal hover.
- **Experience:** Twendee / Tinasoft / Viettel as alternating bands with role, dates, contributions.
- **`OFF TRACK` (pit-light):** bio, open-source (ckforensics), education (PTIT), awards, the human side.
- **Footer:** oversized line ("ALWAYS PUSHING."), pages, socials (GitHub, LinkedIn), `GET IN TOUCH`, copyright.
- **Contact:** oversized `phong.28.retzka@gmail.com`, socials, availability.

## Imagery & Iconography

- **No. 28 livery mark** and **TNP monogram** — the logo system and primary visual.
- **Cut-out McLaren MCL40** (`/media/mclaren-car.webp`, bg removed via rembg isnet+alpha-matting, sharpened, ~230KB) — the transition hero asset.
- **Track-line SVG motifs**, telemetry/HUD graphic elements, carbon-weave texture at low opacity on panels.
- **Avoid:** stock "developer at laptop" photos, generic 3D blobs, gradient-mesh backgrounds, emoji icons.

## Brand Motifs (recurring)

`28` · `FRONTEND DEVELOPER | FORWARD DEPLOYED AI ENGINEER` · `ON TRACK / OFF TRACK` · papaya glow · telemetry readouts · McLaren livery wipe with the diving car.
