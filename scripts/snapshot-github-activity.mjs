#!/usr/bin/env node
// Writes src/content/github-activity.json: the last year of GitHub contribution counts for one user.
// Run it by hand (`npm run snapshot:activity`) when you want the Home page strip refreshed. It needs the GitHub CLI
// signed in (`gh auth login`); the site itself never calls GitHub at runtime and ships no token.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const login = process.argv[2] ?? 'phong28zk'
const out = resolve(dirname(fileURLToPath(import.meta.url)), '../src/content/github-activity.json')

const query = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`

const raw = execFileSync('gh', ['api', 'graphql', '-f', `query=${query}`, '-F', `login=${login}`], { encoding: 'utf8' })
const calendar = JSON.parse(raw).data.user.contributionsCollection.contributionCalendar

// Only counts are kept (no repository names), one array of 7 per week, Sunday first; null pads the partial first and last week.
const weeks = calendar.weeks.map((week) => {
  const days = Array(7).fill(null)
  for (const day of week.contributionDays) days[new Date(`${day.date}T00:00:00Z`).getUTCDay()] = day.contributionCount
  return days
})
const firstWeek = calendar.weeks[0].contributionDays
const lastWeek = calendar.weeks.at(-1).contributionDays

const snapshot = {
  login,
  from: firstWeek[0].date,
  to: lastWeek.at(-1).date,
  total: calendar.totalContributions,
  generatedAt: new Date().toISOString().slice(0, 10),
  weeks,
}

mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, `${JSON.stringify(snapshot)}\n`)
console.log(`${login}: ${snapshot.total} contributions, ${snapshot.from} to ${snapshot.to}, ${weeks.length} weeks -> ${out}`)
