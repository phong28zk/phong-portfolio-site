import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router'
import appCss from '../styles.css?url'
import { SmoothScroll } from '../components/site/smooth-scroll'
import { MagneticCursor } from '../components/site/magnetic-cursor'
import { SiteNav } from '../components/site/site-nav'
import { RouteTransition } from '../components/site/route-transition'
import { RaceStartIntro } from '../components/site/race-start-intro'
import { BlueprintBackdrop } from '../components/site/blueprint-backdrop'
import { ModelCredit } from '../components/site/model-credit'

const siteUrl = 'https://phong28os.pages.dev'
const siteTitle = 'Tran Nam Phong — Frontend Developer · Forward Deployed AI Engineer'
const siteDescription =
  'Tran Nam Phong, frontend developer and forward deployed AI engineer. Two years shipping production Web2 and Web3 frontends in React, Next.js and TypeScript.'
const ogImageUrl = `${siteUrl}/og-image.png`

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { name: 'theme-color', content: '#2A5AA8' },
      { title: siteTitle },
      { name: 'description', content: siteDescription },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: 'TNP28' },
      { property: 'og:url', content: siteUrl },
      { property: 'og:title', content: siteTitle },
      { property: 'og:description', content: siteDescription },
      { property: 'og:image', content: ogImageUrl },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { property: 'og:image:alt', content: 'Tran Nam Phong portfolio preview with TNP28 racing identity' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: siteTitle },
      { name: 'twitter:description', content: siteDescription },
      { name: 'twitter:image', content: ogImageUrl },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'preload', href: '/fonts/D-DINCondensed-Bold.otf', as: 'font', type: 'font/otf', crossOrigin: 'anonymous' },
      { rel: 'preload', href: '/fonts/D-DIN-Bold.otf', as: 'font', type: 'font/otf', crossOrigin: 'anonymous' },
      { rel: 'canonical', href: siteUrl },
      { rel: 'icon', type: 'image/png', href: '/favicon.png' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      { rel: 'image_src', href: ogImageUrl },
    ],
  }),
  component: RootComponent,
})

function RootComponent() {
  return (
    <RootDocument>
      <BlueprintBackdrop />
      <RaceStartIntro />
      <MagneticCursor />
      <RouteTransition />
      <SiteNav />
      <ModelCredit />
      <SmoothScroll>
        {/* Page content stacks above the fixed blueprint backdrop (--z-grid). */}
        <div className="relative z-[var(--z-content)]">
          <Outlet />
        </div>
      </SmoothScroll>
    </RootDocument>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
