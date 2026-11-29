import { createFileRoute } from '@tanstack/react-router'
import { RaceHero } from '../components/hero/race-hero'

export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  return (
    <RaceHero />
  )
}
