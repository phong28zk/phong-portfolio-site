import { createFileRoute } from '@tanstack/react-router'
import { RaceHero } from '../components/hero/race-hero'
import { MarqueeBand } from '../components/site/marquee-band'

export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  return (
    <>
      <RaceHero />
      <div className="pb-10 pt-2">
        <MarqueeBand variant="outline" />
      </div>
    </>
  )
}
