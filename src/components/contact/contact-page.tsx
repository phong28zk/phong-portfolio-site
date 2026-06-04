import { useRef } from 'react'
import { useScrollReveal } from '../../lib/use-scroll-reveal'
import { ContactHero } from './contact-hero'
import { SiteFooter } from '../site/site-footer'

export function ContactPage() {
  const scope = useRef<HTMLElement>(null)
  useScrollReveal(scope)

  return (
    <main ref={scope} className="flex min-h-screen flex-col bg-bg pt-28">
      <div className="flex-1">
        <ContactHero />
      </div>
      <SiteFooter />
    </main>
  )
}
