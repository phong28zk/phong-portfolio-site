import { createFileRoute, notFound } from '@tanstack/react-router'
import { PitLabPage } from '../components/site/pit-lab-page'

// A maintenance page for the dev server only: in a production build it is not prerendered (see vite.config.ts) and the
// route itself answers "not found", so a visitor who types the URL never reaches it.
export const Route = createFileRoute('/pit-lab')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound()
  },
  head: () => ({
    meta: import.meta.env.DEV
      ? [{ title: 'Pit Lab — Tran Nam Phong · No. 28' }, { name: 'robots', content: 'noindex, nofollow' }]
      : [{ title: 'Not Found — Tran Nam Phong · No. 28' }, { name: 'robots', content: 'noindex' }],
  }),
  component: PitLabPage,
})
