import { createFileRoute } from '@tanstack/react-router'
import { OffTrackPage } from '../components/off-track/off-track-page'

export const Route = createFileRoute('/off-track')({
  head: () => ({
    meta: [
      { title: 'Off Track — Tran Nam Phong · No. 28' },
      {
        name: 'description',
        content:
          'The human side of Tran Nam Phong: profile, the ckforensics open-source CLI, education at PTIT, and honours.',
      },
    ],
  }),
  component: OffTrackPage,
})
