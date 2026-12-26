# Design

> Design system for the Tran Nam Phong "No. 28 / Frontend Developer | Forward Deployed AI Engineer" portfolio.
> Identity: **software-engineering blueprint** (blueprint-blue paper, white hairline drafting, Red Bull yellow as the single accent, red reserved for the No.28). Structure: **developer portfolio with motorsport-grade precision**.
> Unofficial fan-made portfolio, not affiliated with Red Bull. Tokens live in `src/styles.css` (`@theme`); this file explains the intent behind them.

## Visual Theme

Every screen reads as one engineering drawing: blueprint-blue paper with a faint 16 px minor / 64 px major grid and grain, white hairline drafting of software subjects, and dimension lines and callouts written as code. White is the ink, **Red Bull yellow** is the energy (active state, highlights), and **red** appears only on the No.28 and as fills or large shapes (hazard stripe). Confidence comes from contrast and precision, not from decoration.

One recurring number anchors the brand: **28** (from `phong28zk`), drawn as the custom `RaceNumber28` (see Imagery). The developer title is **"FRONTEND DEVELOPER | FORWARD DEPLOYED AI ENGINEER"**.

Theme is **committed blueprint**. One light variant exists: the `OFF TRACK` profile section is a light blueprint sheet (`pit` paper, blue ink), never cream.

## Color Palette

Hex is the source format. Yellow is **accent only** (active states, highlights, focus). Red is **fills and large shapes only**.

```css
@theme {
  --color-bg:          #1d4386;  /* blueprint paper */
  --color-bg-2:        #224b93;  /* raised sheet */
  --color-surface:     #28549e;  /* hover sheet */
  --color-line:        rgba(255,255,255,0.26);  /* minor grid, hairlines */
  --color-line-strong: rgba(255,255,255,0.5);  /* major grid, frames */
  --color-deep:        #06173d;  /* diagonal dark field, footer, intro dark */

  --color-ink:     #f4f7ff;  /* primary text */
  --color-muted:   #c9d4ee;  /* secondary text */
  --color-silver:  #d7dff2;  /* captions, trim, button hover */

  --color-accent:    #ffc906;  /* Red Bull yellow */
  --color-accent-hi: #ffd84a;  /* hover / focus */
  --color-rb-red:    #db0a40;  /* No.28, hazard stripe, large fills */

  --color-pit:     #e6edfb;  /* light blueprint sheet (OFF TRACK profile) */
  --color-ink-pit: #0b2a66;  /* ink on the light sheet */
}
```

**Contrast (measured, on `bg` #1D4386):** `ink` 8.91:1, `muted` 6.43:1, `silver` 7.15:1, `accent` 6.19:1 (all pass 4.5:1 for body text). `rb-red` is **1.88:1, so it is fill-only**: the 28 is red on a white plate. Hairlines (`line` 26%, `line-strong` 50% white) are deliberately strong so dividers read; the paper grid uses its own fainter strokes (minor 16 px at 3%, major 64 px at 5%). On the light sheet, `ink-pit` on `pit` is 11.63:1. Placeholder text uses `muted`.

**Color strategy:** committed blueprint. White ink and hairlines carry the drawing; yellow marks the active thing; red is a rare second voice. The hazard stripe alternates red and white.

**Buttons:** `.btn-primary` is a white fill with blueprint-blue text; `.btn-secondary` is a 1 px white outline (drawn as an inset shadow so the chamfer does not cut it). Both combine with `.clip-chamfer`, and `.btn-hazard` adds the red/white underline on hover.

## Typography

Four families, each off the reflex-reject list.

- **Signature: `D-DIN Condensed` Bold (fallback `D-DIN` Bold).** The oversized statement face (`--font-signature`): the `TRAN NAM PHONG` hero name, page words (`ON TRACK`, `OFF TRACK`, `GARAGE`), menu links, and the TNP letters of the logo (D-DIN Bold, outlined). Datto D-DIN, SIL OFL, self-hosted in `public/fonts/` with the licence at `public/fonts/D-DIN-OFL.txt`. Reserved for short, large words; never body.
- **Display: `Archivo` (variable, Expanded + Black 800-900).** Structural uppercase: section headings (`FEATURED PRODUCTS`, `EXPERIENCE`, `HALL OF FAME`), the footer sign-off, `THE DEVELOPER`. Tracking `-0.02em` to `-0.03em`.
- **Body / UI: `Mona Sans` (variable, 400-700).** Paragraphs, labels, nav, buttons.
- **Mono / code: `Google Sans Code` (variable).** Stat readouts, timestamps, title-block text, callouts, menu index prefixes. This is the drafting voice.

**Scale:** fluid `clamp()`, ratio ~1.3. Hero name `clamp(2.9rem, 8.4vw, 6.4rem)`; page titles `clamp(3rem, 12vw, 6rem)`; menu links `clamp(2.5rem, 6vw, 5rem)`; section title `clamp(2rem, 6vw, 4.5rem)`; body `1rem`-`1.125rem`, line-height `1.6`, max `68ch`. `text-wrap: balance` on h1-h3; `text-wrap: pretty` on prose.

No tracked uppercase eyebrow over every section. Section identity comes from the big title plus a single compact index code (e.g. `P01 / FEATURED PRODUCTS`) used as deliberate brand grammar.

## Layout

- 12-column fluid grid, `clamp()` gutters that breathe on large viewports. Vary rhythm: tight stat clusters, generous section separations.
- Full-bleed alternating: blueprint-blue sections dominate; the single light `pit` sheet creates one contrast beat on `OFF TRACK`.
- Asymmetry is allowed and encouraged for the hero and the timeline.
- Cards are not the default. Use the `Featured Products` table and the `HALL OF FAME` grid; never nest cards.
- Semantic z-index scale in `src/styles.css`: `--z-base:0; --z-grid:1; --z-content:2; --z-nav:40; --z-overlay:50; --z-cursor:60; --z-transition:70` (no magic 999s).

## Motion

High energy, engineering discipline. Library stack: **Lenis** (smooth scroll) + **GSAP/ScrollTrigger** (reveals, pins, count-ups). Ease with `expo`/`quart` out curves; no bounce, no elastic. Animate only transform, opacity and SVG `stroke-dashoffset`.

- **Page transitions, "PIT STOP":** a blueprint curtain sweeps up into a pit-stop beat: a `PIT STOP` header and live stopwatch count to a 2.0-2.5 s stop; the cut-out car dives into the box over the **No.28** (lower z-layer, rising from below), holds, then launches nose-first to bottom-left with a **white tyre-smoke burst**; the clock freezes and **`PERFECT PITSTOP`** flashes before the curtain reveals the page. Motion blur and diagonal speed lines throughout.
- **Blueprint backdrop:** one static layer, `blueprint-backdrop.tsx`, mounted once in `__root.tsx` behind every page. It paints the blueprint paper (`.bg-blueprint-paper`) and the route's `BlueprintCluster` (picked in `src/content/blueprint-sheets.ts`) from `blueprint-symbols.tsx` (ids `home`, `on-track`, `off-track`, `garage`, `contact`). The cluster and the field behind it share one opacity, 4%. Behind the cluster, `BlueprintMotifField` (`blueprint-motif-field.tsx`) scatters 35 motifs on a jittered 7x5 grid, seeded per route, at 4% opacity: code motifs plus the typography, design-system and design-pattern drawings in `blueprint-design-motifs.tsx` (type specimen, type scale, colour tokens, spacing scale, 12-column grid, button anatomy, easing curve, token tiers, atomic design, kerning pair, observer UML, breakpoints) and Material Design 3 component specs in `blueprint-component-motifs.tsx` (FAB, switch, chips, card, slider, outlined text field, checkbox/radio, navigation bar, snackbar, segmented button, top app bar). Each one is upright or gently tilted (±5° or ±10°). Above the page content, `BlueprintFrameGlass` (same file) frosts the margins outside the sheet frame: left, right and below the frame, `bg/45` over a 6 px backdrop blur, so text that scrolls out of the sheet blurs behind glass. It also carries the three frame rules, which run edge to edge (left, right, bottom; the navbar border is the top). The navbar is the same glass (`bg/55`, 10 px blur). Clusters are white-hairline drawings of coding subjects: framework marks as line art, AI-agent loops, MCP diagrams, git graphs, code-labelled dimension lines. **No race car is drawn on the sheets.** The layer is static: clusters render fully drawn (`.bp-static`), with no draw-on. The 3D model's CC BY 4.0 credit sits in the site footer, not in a fixed corner box. The layer is decorative and hidden from assistive tech. Pages leave their own background unpainted so it shows; the light `pit` sheet stays opaque. There are no running type bands between sections.
- **Magnetic custom cursor:** a ring/dot (carrying the No.28) that scales and pulls toward interactive elements. Hover over large type is a subtle magnetic letter pull.
- **Telemetry counters:** career stats count up on scroll-into-view (`2`, `6`, `$20M`, `45+`).
- **Work visuals:** each open product row can carry a flow diagram (`src/components/visuals/flow-diagram.tsx`, content in `src/content/work-visuals.ts`): boxes joined by arrows, with small packets travelling along them (SMIL, paused off-screen, absent under reduced motion). The skill-pack row adds a "Ran / not run" ledger that states the unmeasured parts as plainly as the measured ones. Every box and number is read from the project it describes.
- **Product rows hover:** table rows reveal product detail on hover/tap with a row index. Rows open only on real pointer movement and never while the page is scrolling.
- **Reduced motion:** every one of the above has a `prefers-reduced-motion: reduce` fallback: instant reveals, native scroll, no cursor takeover, counters render final value, drawings fully drawn.

## Components

- **Menu trigger:** a miniature RB19 side-elevation line drawing in a drafting frame with corner ticks (`menu-blueprint-icon.tsx`), the one drawn car left on the site. On hover and keyboard focus the car drives out of the frame to the right and back in from the left (about 0.75 s, clipped to the frame) with its wheels spinning, and a `</>` fades in. Reduced motion: static.
- **Menu layout (`fullscreen-menu.tsx`):** celine-style, left-aligned. A 3-row grid (bar / body / foot) with hairline rules on `bg-blueprint-paper`; logo, links and email share one gutter. Links are D-DIN Condensed with mono `01 /`..`05 /` prefixes; the active link is yellow with `// you are here`. From `md` up, the right panel shows the `BlueprintCluster` of the hovered or focused route (idle = `home`); each cluster carries its own seeded `BlueprintMotifField` (a 4x8 grid with only a narrow band left clear for the cluster, about 24 motifs, same `ink/80` tone, upright and tilted); all panels stay mounted and cross-fade on opacity. On open the sheet slides up from the bottom (transform only), then its content fades in at once. `role="dialog" aria-modal="true"`, focus moves to Close on open and wraps with Tab, Escape closes, focus returns to the trigger.
- **Global nav:** `BrandLogo` left; `ON TRACK · OFF TRACK · GARAGE · CONTACT` right (full-screen menu on mobile). Sticky, slim.
- **Typography hero:** name, role, availability, location and team badge as the first-viewport signal.
- **Telemetry stat bar:** Google Sans Code count-up figures with silver labels.
- **`Featured Products` table:** projects as compact product rows (code, project, stack, outcome, year) with hover-reveal detail.
- **`HALL OF FAME` grid:** the GARAGE, tech stack as a grid of "kit" tiles (Frontend, State/Forms, Platform/Web3, Tooling/Agents), yellow hover.
- **Experience:** Twendee / Tinasoft / Viettel as alternating bands with role, dates, contributions.
- **`OFF TRACK` (light sheet):** bio, open-source (ckforensics), education (PTIT), awards, the human side.
- **Footer:** oversized line ("ALWAYS PUSHING."), pages, socials (GitHub, LinkedIn), `GET IN TOUCH`, copyright.
- **Contact:** oversized `phong.28.retzka@gmail.com`, socials, availability.

## Imagery & Iconography

- **No.28 (`RaceNumber28`, `src/components/site/race-number-28.tsx`).** One custom race number: heavy 30-degree sheared strokes with one-cell stepped corners, baked as outlined paths in `race-number-28-paths.ts` (the single source). Always **red on white**. Variants: `sticker` (red digits with a white outer stroke), `plate` (white parallelogram plate behind red digits) and `outline`. Used in the cursor, intro, route transition, logo, favicon and share card. `scripts/check-race-number-28.mjs` asserts the geometry.
- **Logo (`BrandLogo`, `public/media/tnp28-logo.svg`).** "TNP" outlined from D-DIN Bold in white, then the 28 on its white plate in red. A black mask variant (`tnp28-logo-black.svg`) knocks the digits out of the plate for the route transition. `npm run build:brand` (`scripts/build-brand-assets.mjs`) regenerates both SVGs, `favicon.png` and `apple-touch-icon.png` (the 28 fills ~88% of a white tile so it reads at 16 px), `og-image.png` (logo on a blueprint grid) and prints the route transition's `LOGO_HULL`.
- **Transition car** is the live 3D RB22 (`public/models/rb22.glb`) drawn by `src/components/site/rb22-transition-scene.ts`: transparent canvas, dark softbox studio for reflections, a shadow-casting key light, a cool rim light, a low front-left kicker, neutral tone mapping, lifted carbon albedo, and a shadow catcher under the car, rendered at up to 2x; lower front-right three-quarter with the nose to the lower-left, in a 2:1 canvas. The floor keeps its full geometry (190k triangles, 4.5 MB model), carbon gets a clearcoat and the tyres a procedural grain bump. The four wheel nodes spin as the car dives in, slow to a stop in the box, then the two rear wheels rev against the brakes (drawn as a motion-blur disc) while tyre smoke boils off their contact patches and stays behind as the car launches; the body yaws square on arrival and slews on launch. Three.js and the model load in a separate chunk at idle (about 160 KB gzip plus 4.5 MB), the context draws only while a transition runs. Until the scene is ready, or if WebGL or the model fails, the baked LED-grid render `/media/dot-matrix/rb22-dot-matrix-alpha.webp` (built by `scripts/build-dot-matrix.mjs`) stands in. The model keeps its sponsor decals; the baked image hides them. Under the car, `pit-lane-markings.tsx` paints the pit lane: a faint concrete floor with slab joints (fading out radially), white lane edges, a dashed fast-lane line, and a yellow pit box: a stripe down each side of the car that turns outward into a corner at each wheel, the front corners chamfered, as in a real Red Bull box. The lane lines are set from the box's outer edge plus a fixed gap, so the dashed line and the lane edges never touch the box; the far edge sits further out (1.6 m past the box), because perspective squeezes the far side and a smaller gap put it against the far box corners and the far tyres. Every shape is a ground polygon with real width, projected by the scene's own camera (`pitLaneMarkings()`) at the tyres' contact height for the car at rest, so stripes foreshorten like paint and the car stands on them. The layer fades in whole as the panel lands. The stand-in image has no lane.
- **Race-start intro** (`race-start-intro.tsx`, car layer in `intro-car-pass.tsx`, director in `battle-shot-director.ts`) plays once per session inside a blueprint frame (title block `DWG TNP-28 · RACE START · T-5`, hairline light pods, dimension line `5 x 2 LED · pitch 64`, the 28 plate). Five start lights, lights out, then an **8 s, 60 fps photo finish** at Yas Marina: W11 and RB16B run side by side under a finish gantry, the pair arrive at about 345 km/h, the speed ramps down toward the line into a **1/20-speed slow-motion hold**, and the **RB16B nose crosses first, by 12 cm**. A wide screen opens on a low head-on shot, then cuts to the **high finish camera** (upper left, past the line, looking down, zooming with the pair's distance so they fill the frame); a phone held upright stays on that high camera throughout. A dip to black, then 5 s on the RB16B alone at full speed: a high follow shot while the braking W11 drops out of the frame, then 3 s of cuts round the RB16B (five angles, 0.6 s each, all riding with the car); the RB16B blasts past to win by a tenth (9.6 m; the high frame widens with the gap). Every wheel spins about its tyre's real axle (`wheel-true-axle.ts` finds it from the tyre's shape: the RB16B's tyres carry camber and the W11's rears toe, which made them wobble when spun about the node's X), every part (the centre locking nut included) centred on it, and the RB16B's tyres, shipped as polished metal, made matte rubber and repainted as 2021 Softs (red band and P ZERO, white PIRELLI; the texture inside `rb16b.glb` was recoloured from the model's Hard) so they read under the night lights. The RB16B GLB leaves every material at metalness 1, which under the night lights turned the car into a black mirror, so all but its chrome, discs, hubs and mirrors are drawn non-metal and the livery reads as the model's own. Neither the cars nor the camera buzz: no chassis hum, the camera only drifts slowly, and the post pass has no film grain or per-frame sample jitter (both shimmered like a glitch). The rim blur disc is a white smear tinted per car: silver for the RB16B (and the RB22), dark for the W11. The W11's wheels slow as it brakes. The wheels turn with the real (slow-motion) speed, capped per frame so they never strobe, and a rim blur disc (`wheel-motion-blur.ts`, shared with the transition RB22) shows the rest. The 3D keeps a real night photographic look (neutral, slightly cool grade; no duotone, no screen artefacts): bloom and a faint, continuous anamorphic streak only off real lights, and depth of field that keeps both cars sharp end to end and blurs only the world around them. Then it wipes to the page. `npm run check:photo-finish` asserts the duration, lead and rate at the line. The car layer loads while the lights run; if it is not ready after 1.5 s, or the visitor asked to save data, the LED-grid render crosses instead (0.9 s). The route transition waits for the intro before loading its own car. Browsers keep audio blocked until the visitor interacts (Chrome's per-site "Sound: Allow" only unmutes the tab; it does not lift this), so while sound is locked the intro waits on a start sheet (`intro-start-sheet.tsx`: a tilted drafting sheet of the tech stack drawn as a system diagram, with a play button; click or any key), and that press both unlocks sound and starts the lights while the sheet peels off from its bottom-right corner (a fold sweeping diagonally across it, the back of the paper folded over, `sheet-fold-geometry.ts`; the file name avoids "page-peel", which ad blockers block as an ad format); where the browser does allow autoplay the prompt is skipped and the lights and engines play with no click (`intro-engine-sound.ts` follows the playback rate). On a phone held upright the intro first asks to rotate to landscape (`intro-rotate-prompt.tsx`; turning the phone or "continue in portrait" moves on); the start sheet becomes a tall one-column page in portrait and a 2:1 page on short landscape screens, both showing only the main tools, and the gantry shrinks to fit heights from 360 px. Skippable by click; skipped under reduced motion and on repeat visits.
- **Avoid:** stock "developer at laptop" photos, generic 3D blobs, gradient-mesh backgrounds, emoji icons, race cars on the drawing sheets.

## Brand Motifs (recurring)

`28` · `FRONTEND DEVELOPER | FORWARD DEPLOYED AI ENGINEER` · `ON TRACK / OFF TRACK` · blueprint sheet · white hairline drafting · yellow highlight · blueprint curtain wipe with the diving car.
