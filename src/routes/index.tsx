import { createFileRoute } from '@tanstack/react-router'
import { RaceHero } from '../components/hero/race-hero'
import { ActivityHeatmap } from '../components/visuals/activity-heatmap'

export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  return (
    <>
      <RaceHero />
      <ActivityHeatmap />
    </>
  )
}
