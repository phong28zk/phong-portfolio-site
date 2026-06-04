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
import { GutterRails } from '../components/site/gutter-rails'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { name: 'theme-color', content: '#0C0E12' },
      { title: 'Tran Nam Phong — Frontend Developer · Forward Deployed AI Engineer' },
      {
        name: 'description',
        content:
          'Tran Nam Phong, frontend developer and forward deployed AI engineer. Two years shipping production Web2 and Web3 frontends in React, Next.js and TypeScript.',
      },
    ],
    links: [{ rel: 'stylesheet', href: appCss }],
  }),
  component: RootComponent,
})

function RootComponent() {
  return (
    <RootDocument>
      <GutterRails />
      <RaceStartIntro />
      <MagneticCursor />
      <RouteTransition />
      <SiteNav />
      <SmoothScroll>
        <Outlet />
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
