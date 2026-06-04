import { createFileRoute } from '@tanstack/react-router'
import { GaragePage } from '../components/garage/garage-page'

export const Route = createFileRoute('/garage')({
  head: () => ({
    meta: [
      { title: 'Garage — Tran Nam Phong · No. 28' },
      {
        name: 'description',
        content:
          'The full kit: React, Next.js, TypeScript, TanStack, wallet and Web3 surfaces, plus Claude Code, Codex, Antigravity and MCP servers.',
      },
    ],
  }),
  component: GaragePage,
})
