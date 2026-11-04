// GARAGE: the tech kit, grouped. `core` marks the main tools (accent fill).
// Sourced from the CV's Core Technical Strengths.

export type KitItem = { name: string; core?: boolean }
export type KitGroupData = { group: string; items: KitItem[] }

export const kit: KitGroupData[] = [
  {
    group: 'Frontend',
    items: [
      { name: 'React', core: true },
      { name: 'Next.js', core: true },
      { name: 'TypeScript', core: true },
      { name: 'Tailwind CSS', core: true },
      { name: 'SCSS' },
      { name: 'shadcn/ui' },
      { name: 'Material UI' },
      { name: 'HeroUI' },
    ],
  },
  {
    group: 'State, Forms & UI',
    items: [
      { name: 'TanStack Query', core: true },
      { name: 'TanStack Router', core: true },
      { name: 'React Hook Form' },
      { name: 'Zod', core: true },
      { name: 'Zustand' },
      { name: 'Redux Toolkit' },
      { name: 'D3' },
      { name: 'Chart.js' },
      { name: 'Recharts' },
      { name: 'Framer Motion' },
    ],
  },
  {
    group: 'Platform & Web3',
    items: [
      { name: 'REST APIs' },
      { name: 'Axios interceptors' },
      { name: 'JWT auth' },
      { name: 'SIWE' },
      { name: 'Privy' },
      { name: 'wagmi' },
      { name: 'Aptos wallet adapter' },
      { name: 'Cloudflare Workers' },
      { name: 'Cloudinary' },
      { name: 'Sentry' },
      { name: 'Google Analytics 4' },
    ],
  },
  {
    group: 'Tooling & Agents',
    items: [
      { name: 'Claude Code', core: true },
      { name: 'Codex', core: true },
      { name: 'Antigravity', core: true },
      { name: 'MCP servers', core: true },
    ],
  },
]
