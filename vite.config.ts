import { defineConfig } from 'vite'
import tsConfigPaths from 'vite-tsconfig-paths'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// TanStack Start owns the document; viteReact follows the start plugin.
export default defineConfig({
  server: {
    port: 3000,
    // Agent worktrees live under .claude/worktrees and their builds write dist/; watching either reloads the
    // open page on every build elsewhere, which swallows clicks mid-interaction.
    watch: { ignored: ['**/.claude/**', '**/dist/**'] },
  },
  plugins: [
    tsConfigPaths({ projects: ['./tsconfig.json'] }),
    tailwindcss(),
    // Static portfolio: prerender every route to HTML so it can ship as a plain
    // static site (Cloudflare Pages) with no server runtime. Client hydrates for
    // nav + the pit-stop route transition.
    // `/pit-lab` is a dev-only maintenance page; it is left out of the shipped site.
    tanstackStart({ prerender: { enabled: true, crawlLinks: true, filter: (page) => page.path !== '/pit-lab' } }),
    viteReact(),
  ],
})
