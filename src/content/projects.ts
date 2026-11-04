// Featured products + experience. Sourced from the CV.
// English-only content.
import type { ProjectVisualId } from './work-visuals'

export type Project = {
  id: string
  code: string
  name: string
  role: string
  year: string
  stack: string[]
  outcome: string
  bullets: string[]
  /** Diagram shown inside the open row (see work-visuals.ts). */
  visual?: ProjectVisualId
}

export const projects: Project[] = [
  {
    id: 'moneyfi',
    code: 'P01',
    name: 'MoneyFi Ecosystem',
    role: 'Front-end Developer',
    year: 'Feb 2025 – May 2026',
    stack: ['React', 'TypeScript', 'TanStack', 'Aptos / EVM'],
    outcome: '~USD 20M combined transaction volume',
    bullets: [
      'Built the user-facing DeFi surface: dashboard, deposit and withdrawal, leaderboard, referral and campaign modules, covering 45+ vault and dashboard components.',
      'Integrated dual-wallet onboarding across Aptos and 7 EVM chains via Privy and the Aptos wallet adapter, with JWT sessions, automatic token refresh and wallet-mismatch recovery.',
      'Owned the boost campaign engine: treasure-chest spin, countdown, phase detection and optimistic claim-all.',
      'Added analytics, monitoring, type-safe API integration and a client-side Cloudflare Geo-Worker compliance layer with VPN detection and bare-shell fallback.',
    ],
  },
  {
    id: 'twdagentshub',
    code: 'P02',
    name: 'AI Agentic Builder (TWDAgentsHub)',
    role: 'Forward Deployed AI Engineer',
    year: 'Mar 2026 – May 2026',
    stack: ['React', 'NestJS', 'Vercel AI SDK', 'MCP', 'BullMQ', 'Turborepo'],
    outcome: 'Agentic sales pipeline',
    bullets: [
      'Built the agentic core: multi-stage LLM orchestrator for intent routing, planning, tool dispatch and synthesis on the Vercel AI SDK with Anthropic, OpenAI and Google model tiering.',
      'Implemented an MCP server exposing ~20 JWT-scoped sales and CRM tools over ERP adapters.',
      'Shipped lead-generation and qualification agents with confidence-scored field inference, ICP-rubric HOT/WARM/COLD ratings, Telegram lead alerts and BullMQ-scheduled auto-sync.',
      'Rebuilt the embeddable chat-widget as a streaming SPA with lazy-loaded syntax highlighting, a refined sidebar and full keyboard / screen-reader accessibility pass.',
      'Stood up the Turborepo monorepo with a shared Tailwind v4 theme and TypeScript contracts, then hardened tenant-derived JWT, throttling, HMAC webhooks, idempotency and async-mutex concurrency guards.',
    ],
  },
  {
    id: 'shiru',
    code: 'P03',
    name: 'Shiru',
    role: 'Fullstack Developer',
    year: 'Jan 2026 – Apr 2026',
    stack: ['Next.js', 'React Query', 'Zustand', 'Tailwind CSS', 'NestJS'],
    outcome: 'Crypto investment platform',
    bullets: [
      'Led frontend delivery: SIWE wallet sign-in, email/PIN verification, multi-step KYB with Cloudinary uploads, investment survey, dashboard states, strategy and allocation cards.',
      'Built AI Analysis and rebalance preview flows with sell/buy operations, localStorage persistence, idle detection and two-step account deletion.',
      'Owned the admin console: KYB summary/detail views, Assets Under Advisement with chain breakdown, squarified protocol treemap, risk metrics, wallet health monitoring, XLSX export and DAU date-picker.',
      'Contributed NestJS backend work for auth, account deletion tests, account-suspension guard, KYB Cloudinary upload, submission-stats endpoint, multi-chain token resolution and username-change validation.',
    ],
  },
  {
    id: 'ckforensics',
    code: 'P04',
    name: 'ckforensics',
    role: 'Creator, Maintainer',
    year: 'Apr 2026 – Present',
    stack: ['TypeScript', 'Bun', 'SQLite', 'npm'],
    outcome: 'Open source, shipped to npm',
    bullets: [
      'Built and published an open-source CLI and ClaudeKit skill that parses local Claude Code session logs into SQLite.',
      'Surfaces token usage and cost, touched files and workflow insights.',
      'Added interactive hunk-by-hunk review flows and cross-platform npm distribution after 40+ commits.',
    ],
    visual: 'ckforensics',
  },
  {
    id: 'daily-db',
    code: 'P05',
    name: 'Daily DB Schedule',
    role: 'Creator',
    year: 'Oct 2026 – Present',
    stack: ['Cloudflare Workers', 'Durable Objects', 'SQLite + FTS5', 'PGlite'],
    outcome: 'Private, login-gated, runs on Cloudflare',
    bullets: [
      'Turns daily database lesson files into a study app: markdown rendered from SQLite with accent-insensitive FTS5 search.',
      'Runs on Cloudflare: a Worker checks login, origin and request size, and a Durable Object keeps the single owner’s data in SQLite with migrations and a point-in-time bookmark.',
      'Adds Leitner spaced review and an in-browser PostgreSQL sandbox on PGlite.',
    ],
    visual: 'daily-db',
  },
  {
    id: 'skill-packs',
    code: 'P06',
    name: 'Copilot Skill Packs (fe + sys)',
    role: 'Creator',
    year: 'Oct 2026 – Present',
    stack: ['GitHub Copilot skills', 'Markdown + CSV', 'Node.js', 'PGlite'],
    outcome: 'Measured: 40 of 111 verified rows were wrong, then downgraded',
    bullets: [
      'Two skill packs for GitHub Copilot, one for frontend and one for systems and databases: a decision table in SKILL.md points each question to a CSV data row marked verified or unverified.',
      'An answer checker scores the skill choice and the cited row ids. The regex layer caught 32 of 37 seeded bugs.',
      'Re-checking against sources found 40 of 111 verified rows wrong (36.0%), so all 40 were downgraded. Behaviour on real Copilot has not been run yet.',
    ],
    visual: 'skill-packs',
  },
]

export type Season = {
  company: string
  role: string
  period: string
  bullets: string[]
}

export const seasons: Season[] = [
  {
    company: 'Twendee Limited Software',
    role: 'Front-end · Forward Deployed AI',
    period: 'Feb 2025 – May 2026',
    bullets: [
      'Built the TWDAgentsHub agent backend and both frontends: LLM orchestrator, MCP server over ERP adapters, admin dashboard and embeddable streaming chat-widget.',
      'Shipped user-facing Web3 surfaces across MoneyFi and Shiru: wallet onboarding, transaction states, data visualisation and role-based workflows.',
      'Designed and delivered a shared design system with reusable components, design tokens and locale handling across HR, recruitment and admin modules.',
      'Partnered on API contracts and shared TypeScript types, stepping into NestJS/Prisma when the frontend and API had to ship in lockstep.',
    ],
  },
  {
    company: 'Tinasoft JSC',
    role: 'Front-end Developer',
    period: 'Aug 2024 – Jan 2025',
    bullets: [
      'Reusable Next.js and TypeScript modules for client projects, with a clean component structure and a sane API layer.',
    ],
  },
  {
    company: 'Viettel High Tech',
    role: 'Software Intern',
    period: 'Jun 2024 – Aug 2024',
    bullets: [
      'Research, data-flow tracing and testing on telecom systems in a structured engineering team.',
    ],
  },
]
