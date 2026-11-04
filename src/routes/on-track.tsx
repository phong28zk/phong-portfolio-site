import { createFileRoute } from '@tanstack/react-router'
import { OnTrackPage } from '../components/on-track/on-track-page'

export const Route = createFileRoute('/on-track')({
  head: () => ({
    meta: [
      { title: 'On Track — Tran Nam Phong · No. 28' },
      {
        name: 'description',
        content:
          'Featured products: MoneyFi, TWDAgentsHub, Shiru, ckforensics, Daily DB Schedule and the Copilot skill packs, plus experience at Twendee, Tinasoft and Viettel High Tech.',
      },
    ],
  }),
  component: OnTrackPage,
})
