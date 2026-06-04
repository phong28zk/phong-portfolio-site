import { createFileRoute } from '@tanstack/react-router'
import { ContactPage } from '../components/contact/contact-page'

export const Route = createFileRoute('/contact')({
  head: () => ({
    meta: [
      { title: 'Contact — Tran Nam Phong · No. 28' },
      {
        name: 'description',
        content:
          'Get in touch with Tran Nam Phong, frontend developer and forward-deployed AI engineer based in Ha Noi. Open to roles, freelance and collaborations.',
      },
    ],
  }),
  component: ContactPage,
})
