# Design

> Seed design system for the Tran Nam Phong "No. 28 / Frontend Developer | Forward Deployed AI Engineer" portfolio.
> Identity: **Red Bull RB22-inspired** (deep navy surfaces, gold accent, red as a rare second voice, silver trim). Structure: **developer portfolio with motorsport-grade precision**.
> Unofficial fan-made portfolio, not affiliated with Red Bull. Tokens live in `src/styles.css` (`@theme`); this file explains the intent behind them.

## Visual Theme

A drenched navy technical workspace lit by one signature color: **RB22 gold**. The surface is dark almost everywhere; gold is the energy, silver is the trim, off-white is the voice, and red appears only as fills and large shapes (hazard stripe, logo shards). It should feel like a telemetry HUD: machined, aerodynamic, instrument-grade. Confidence comes from contrast and precision, not from decoration.

One recurring number anchors the brand: **28** (from `phong28zk`). It appears as a livery mark, a section index, and the loader glyph. The developer title is **"FRONTEND DEVELOPER | FORWARD DEPLOYED AI ENGINEER"**.

Theme is **committed dark** (one drenched dark world) with a single optional **pit-light** section (cool silver, never cream) for contrast on the `OFF TRACK` / human side.

## Color Palette

OKLCH is the source format; hex in comments is the visual target. Gold is **accent + large type only**, never small body copy. Red is **fills and large shapes only**.

```css
@theme {
  /* base surfaces — deep navy */
  --color-bg:       oklch(0.15 0.045 265);  /* #040A1E  page background */
  --color-bg-2:     oklch(0.185 0.05 265);  /* #081129  panel */
  --color-surface:  oklch(0.23 0.055 265);  /* #101B37  raised surface (use sparingly) */
  --color-line:     oklch(0.33 0.06 265);   /* #263454  hairline, grid, table rules */

  /* ink */
  --color-ink:      oklch(0.97 0.008 265);  /* #F2F5FB  primary text */
  --color-muted:    oklch(0.76 0.03 265);   /* #A8B1C5  secondary text */
  --color-silver:   oklch(0.84 0.02 265);   /* #C4CBD8  chrome trim, captions */

  /* signature — RB22 gold */
  --color-accent:     oklch(0.8 0.15 85);   /* brand accent */
  --color-accent-hi:  oklch(0.86 0.15 90);  /* #F7CC4B  hover / glow / focus */
  --color-accent-dim: oklch(0.58 0.12 80);  /* #9F7100  muted gold, inactive, underlays */

  /* RB22 red — fills and large shapes only */
  --color-rb-red:   oklch(0.58 0.23 27);    /* #E3121E  hazard stripe, logo shards */

  /* pit-light section (cool silver — explicitly NOT cream/beige) */
  --color-pit:      oklch(0.94 0.01 265);
  --color-ink-pit:  oklch(0.18 0.04 265);
}
```

**Contrast (measured):** `ink` on `bg` 18.08:1. `muted` on `bg` 9.18:1. `accent` on `bg` ≈ 10.4:1 (safe for accent text and large type). `accent-dim` on `bg` 4.53:1 (passes AA for text, used for outlines and inactive states). `rb-red` on `bg` 4.10:1 and `ink` on `rb-red` 4.41:1: below AA for small text, so red never carries small copy. Placeholder text uses `muted`, never lighter.

**Color strategy:** Committed / Drenched. Gold carries the brand; red is a rare second voice, never body text. The hazard stripe alternates gold and red.

## Typography

Three families plus one signature display face, each off the reflex-reject list.

- **Signature — `SBB Papaya`** (font file name only; the face is unrelated to the old orange theme). The oversized statement face: the `TRAN NAM PHONG` hero name, the page section words (`ON TRACK`, `OFF TRACK`, `GARAGE`) and the `28` transition glyph. Stylized and angular — reserved for short, large words only; never long phrases or body, where legibility suffers. Single weight; scale carries the weight. Tracking `+0.01em` to `+0.02em`.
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

- **Page transitions — "PIT STOP":** a navy curtain sweeps up into a pit-stop beat — a `PIT STOP` header + live stopwatch counts to a 2.0–2.5s stop time; the cut-out car dives into the box (top-right) over the **No.28** (gold, lower z-layer, rising from below), holds for the stop, then launches out nose-first to bottom-left with a **gold smoke burst**; the clock freezes and **`PERFECT PITSTOP`** flashes before the curtain reveals the page. Motion blur + diagonal speed lines throughout. Car is small enough that the 28 reads behind it. **Highlight video:** when the clip is already buffered (idle preload, skipped under `saveData`; a 9:16 cut for portrait screens) the panel plays a rendered ~2.9s "fastest pit stop" instead — overhead wide, low nose-jack lift, tyre close-ups, launch with gold smoke, slow-motion replay with the stopwatch locked at a stylised 2.14s — then hard-cuts to the TNP28 banner reveal. Faceless navy crew, no extra brand marks; only the car carries the licensed marks. The clips are rendered offline (`npm run render:pitstop`, `scripts/pitstop/`); not-ready, reduced motion or `saveData` fall back to the timeline above.
- **Moving backgrounds:** a fixed field of thin gold contour lines (a topographic map, every fifth line a little stronger) drifts slowly behind every page and brightens near the pointer; it is one small WebGL2 shader (`contour-field.tsx`, `contour-field-shader.ts`) drawn at half resolution once per display frame, with no three.js. It is fixed to the screen and does not move with scrolling. It sits below page content, so pages leave their own background unpainted and let it show; the pit-light section stays opaque. It pauses while the tab is hidden or the race-start intro is up, draws one still frame under reduced motion, and falls back to a slowly drifting SVG of contour loops without WebGL2. It is decorative and hidden from assistive tech. There are no running type bands between sections (tried and removed).
- **Magnetic custom cursor:** a gold ring/dot that scales and pulls toward interactive elements. Hover over large type = subtle magnetic letter pull.
- **Telemetry counters:** career stats count up on scroll-into-view (`2`, `6`, `$20M`, `45+`).
- **Work visuals:** each open product row can carry a flow diagram (`src/components/visuals/flow-diagram.tsx`, content in `src/content/work-visuals.ts`): boxes joined by arrows, with small gold packets travelling along them (SMIL, paused off-screen, absent under reduced motion). The skill-pack row adds a "Ran / not run" ledger that states the unmeasured parts as plainly as the measured ones. Experience has a three-sector career circuit that draws once on entering view; Home ends with a GitHub activity grid from a build-time snapshot (`npm run snapshot:activity`, counts only, no runtime request). Every box and number is read from the project it describes, so a diagram is edited only against that project.
- **Product rows hover:** table rows reveal product detail on hover/tap with a gold row index. Rows open only on real pointer movement and never while the page is scrolling, so a parked cursor cannot reflow the list mid-scroll.
- **Reduced motion:** every one of the above has a `prefers-reduced-motion: reduce` fallback — instant reveals, native scroll, no cursor takeover, counters render final value.

## Components

- **Menu trigger:** a sun disc cut into three gold shards (`menu-shards-icon.tsx`); on hover and keyboard focus the shards slide in a seamless 3.2 s loop, and settle back to rest on leave. Reduced motion: no loop.
- **Global nav:** `TRAN NAM PHONG` / `28` monogram left; `ON TRACK · OFF TRACK · GARAGE · CONTACT` right (full-screen navy overlay menu on mobile). Sticky, slim.
- **Typography hero:** name, role, availability, location and team badge as the first-viewport signal.
- **Telemetry stat bar:** Geist Mono count-up figures with silver labels.
- **`Featured Products` table:** projects as compact product rows (code, project, stack, outcome, year) with hover-reveal detail.
- **`HALL OF FAME` grid:** the GARAGE — tech stack as a grid of "kit" tiles (Frontend, State/Forms, Platform/Web3, Tooling/Agents), gold hover.
- **Experience:** Twendee / Tinasoft / Viettel as alternating bands with role, dates, contributions.
- **`OFF TRACK` (pit-light):** bio, open-source (ckforensics), education (PTIT), awards, the human side.
- **Footer:** oversized line ("ALWAYS PUSHING."), pages, socials (GitHub, LinkedIn), `GET IN TOUCH`, copyright.
- **Contact:** oversized `phong.28.retzka@gmail.com`, socials, availability.

## Imagery & Iconography

- **No. 28 livery mark** and **TNP monogram** — the logo system and primary visual.
- **Transition car** is the live 3D RB22 (`public/models/rb22.glb`) drawn by `src/components/site/rb22-transition-scene.ts`: transparent canvas, a dark softbox studio for reflections (so the lacquer mirrors long highlights), a shadow-casting key light, a cool rim light, a low front-left kicker that skims the floor, neutral tone mapping (keeps the reds from washing out), lifted carbon albedo so the floor and wings show their weave, and a shadow catcher under the car, rendered at up to 2x; lower front-right three-quarter with the nose to the lower-left, in a 2:1 canvas. The floor keeps its full geometry (190k triangles, 4.5 MB model), carbon gets a clearcoat and the tyres a procedural grain bump. The wheels are the model's four wheel nodes: they spin as the car dives in, slow to a stop in the box, then the two rear wheels rev against the brakes (11,000 rpm, drawn as a motion-blur disc because that speed strobes at 60 fps) while tyre smoke puffs boil off their contact patches and stay behind as the car launches along its own axis; the body yaws square on arrival and slews on launch. Three.js and the model load in a separate chunk at idle (about 160 KB gzip plus 4.5 MB), the context draws only while a transition runs, and nothing is filtered at runtime. Until the scene is ready, or if WebGL or the model fails, the baked LED-grid render `/media/dot-matrix/rb22-dot-matrix-alpha.webp` (built by `scripts/build-dot-matrix.mjs`) stands in. The model keeps its sponsor decals; the baked image hides them.
- **Race-start intro** (`src/components/site/race-start-intro.tsx`, car layer in `intro-car-pass.tsx`) plays once per session: five start lights, lights out, the screen drops dark, the live RB22 crosses it in under a second without stopping (rear wheels blurred, a few smoke puffs left behind, a synthesised engine pass in `intro-engine-sound.ts`), then the curtain lifts. The car and model load while the lights run; if they are not ready after 1.5 s, or the visitor asked to save data, the LED-grid render crosses instead. The route transition waits for the intro before loading its own copy of the car. Browsers keep audio blocked until the visitor interacts, so a cold first load is usually silent; the sound starts after the first click or key press. Skippable by click; skipped under reduced motion and on repeat visits.
- **Track-line SVG motifs**, telemetry/HUD graphic elements, carbon-weave texture at low opacity on panels.
- **Avoid:** stock "developer at laptop" photos, generic 3D blobs, gradient-mesh backgrounds, emoji icons.

## Brand Motifs (recurring)

`28` · `FRONTEND DEVELOPER | FORWARD DEPLOYED AI ENGINEER` · `ON TRACK / OFF TRACK` · gold glow · telemetry readouts · navy livery wipe with the diving car.
