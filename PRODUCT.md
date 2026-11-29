# Product

## Register

brand

## Users

**Primary:** Technical hiring managers, engineering leads, and recruiters at product companies (Web2 and Web3) evaluating a frontend developer / forward-deployed AI engineer. Context: skimming many candidates fast, often on a phone between meetings. They want proof, in under a minute, that this person has shipped hard frontend and agentic product work, not a list of frameworks.

**Secondary:** Potential clients and collaborators, fellow engineers, and the Vietnamese tech community.

**Job to be done:** Land on the site, feel the difference within seconds, scan `Featured Products` (real shipped projects with real numbers), and leave convinced enough to reach out. Decision, then contact.

## Product Purpose

A personal portfolio for **Tran Nam Phong** — "Frontend Developer | Forward Deployed AI Engineer", No. **28** — built as a high-performance developer portfolio with a software-engineering blueprint visual language (Red Bull-inspired accents) (an unofficial fan-made site, not affiliated with Red Bull). It is developer-first: a typography-led hero, telemetry-style career stats, a `Featured Products` table of shipped products (MoneyFi, Shiru, TWDAgentsHub, ckforensics, Daily DB Schedule, Copilot skill packs), a `GARAGE` of his frontend and agentic tooling stack, and an `OFF TRACK` human side.

The visual framing makes the portfolio memorable in a sea of dark-mode card grids, while every flourish stays anchored to verifiable work. Success = a hiring manager remembers the developer, trusts the numbers, and sends the message.

## Brand Personality

**Precision · Speed · Confidence.**

The voice is a senior frontend engineer's calm crossed with a forward-deployed builder's precision: exact, fast, never padded. It speaks in specifics and telemetry (`2 YRS`, `FEATURED PRODUCTS`, `$20M VOLUME`, `45+ COMPONENTS`), not adjectives. Confident without boasting — the verified numbers carry the bravado so the copy doesn't have to. When it talks about the work, it leads with the hard surfaces: auth flows, compliance layers, concurrency races, design systems.

## Anti-references

- **Generic dark dev-portfolio.** Near-black + one purple gradient + a grid of identical project cards + a hero metric template. The default GitHub-bio look. We are the opposite of forgettable.
- **AI-SaaS cream / editorial template.** Warm-neutral background, tiny tracked uppercase eyebrows over every section, editorial-serif italic headings. The saturated 2026 AI default. Never.
- **A 1:1 clone of the Lando Norris site.** It is a reference for *structure and quality bar*, not a skin to copy. The identity is blueprint-themed and Red Bull-inspired (blueprint blue / white / yellow accent, red reserved for the No.28), the content is Phong's, and the signature number is 28. It must feel like Phong, not like a re-themed Lando page.

## Design Principles

1. **The developer, not the dashboard.** Every element serves the story of Phong as a high-performance operator. Engineering proof comes first; the race frame stays secondary.
2. **Telemetry honesty.** Numbers are real, sourced from the CV, and specific. Specificity is the credibility. No vague superlatives, no invented metrics, no "10x" language.
3. **Engineering discipline.** Precision under speed. Motion is quick and intentional; restraint is part of the performance. A page that twitches everywhere reads as nervous, not fast.
4. **Show the hard surfaces.** Lead with the difficult work, the parts most portfolios hide: airtight auth, geo-compliance fallbacks, optimistic claim engines, shared design systems, concurrency hardening. That is where the skill is visible.
5. **One English identity.** The site ships as a single English version with copy, layout, and motion tuned to technical hiring.

## Accessibility & Inclusion

- Target **WCAG 2.2 AA**. Body text ≥ 4.5:1, large text ≥ 3:1 against its background (white and yellow on blueprint blue both clear it comfortably; yellow is reserved for accents, never small body copy; red is 2.69:1 on blue, so it is used for fills and large shapes only, such as the No.28 on its white plate).
- **Reduced motion is mandatory, not optional.** This is a motion-heavy site (smooth scroll, page-transition wipes, magnetic cursor, count-up telemetry). Every animation needs a `prefers-reduced-motion: reduce` path: instant section reveals, no cursor takeover, no scroll hijack beyond native.
- Full keyboard operability and visible focus states (yellow focus ring). The custom cursor never removes native affordances; links and buttons stay real, labelled, and tabbable.
- Content visible by default; reveal animations only enhance an already-rendered state, so headless renderers and hidden tabs never ship a blank section.
- Respect screen readers: visible labels and `aria-label`s stay literal ("Selected projects", "Contact"), so the theme never obscures meaning.
