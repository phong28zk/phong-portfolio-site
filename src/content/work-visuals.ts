// Content for the work visuals: flow diagrams, the honesty ledger and the career track map.
// Every box and number below is read from the project it describes (see the source list in
// plans/261104-1317-portfolio-f1-upgrade/reports/diagram-sources.md); nothing here is invented.

export type FlowNode = {
  id: string
  label: string
  /** Up to two short lines under the label. */
  sub: string[]
  /** Grid position; fractions are allowed. */
  col: number
  row: number
}

export type FlowEdge = {
  from: string
  to: string
  label?: string
}

export type FlowDiagramData = {
  id: string
  /** Accessible name of the diagram. */
  title: string
  nodes: FlowNode[]
  edges: FlowEdge[]
}

export type ProjectVisualId = 'daily-db' | 'skill-packs' | 'ckforensics'

export const flowDiagrams: Record<ProjectVisualId, FlowDiagramData> = {
  'daily-db': {
    id: 'daily-db',
    title: 'Daily DB Schedule: from lesson files to a login-gated app on Cloudflare',
    nodes: [
      { id: 'lessons', label: 'Lesson files', sub: ['day-NN-* markdown', 'from a Claude Code task'], col: 0, row: 0 },
      { id: 'sync', label: 'sync.mjs', sub: ['copies into content/', 'daily.mjs commits, no push'], col: 1, row: 0 },
      { id: 'sqlite', label: 'SQLite + FTS5', sub: ['renders markdown', 'accent-insensitive search'], col: 2, row: 0 },
      { id: 'build', label: 'build-cloud', sub: ['cloud-content.json'], col: 3, row: 0 },
      { id: 'worker', label: 'Worker', sub: ['login and origin checks', 'request size caps'], col: 3, row: 1 },
      { id: 'store', label: 'Durable Object', sub: ['SQLite store, one owner', 'migrations, PITR bookmark'], col: 2, row: 1 },
      { id: 'browser', label: 'Browser', sub: ['Leitner spaced review', 'PGlite SQL sandbox'], col: 1, row: 1 },
    ],
    edges: [
      { from: 'lessons', to: 'sync' },
      { from: 'sync', to: 'sqlite' },
      { from: 'sqlite', to: 'build' },
      { from: 'build', to: 'worker' },
      { from: 'worker', to: 'store', label: '/api/*' },
      { from: 'store', to: 'browser' },
    ],
  },
  'skill-packs': {
    id: 'skill-packs',
    title: 'fe-skill-pack: how one question becomes a scored answer',
    nodes: [
      { id: 'question', label: 'Question', sub: ['asked in Copilot chat'], col: 0, row: 0 },
      { id: 'pick', label: 'Pick a skill', sub: ['matched on the skill', 'description field'], col: 1, row: 0 },
      { id: 'step0', label: 'Step 0', sub: ['reads package.json', 'of the target repo'], col: 2, row: 0 },
      { id: 'table', label: 'Decision table', sub: ['inside SKILL.md'], col: 3, row: 0 },
      { id: 'row', label: 'CSV data row', sub: ['status per row:', 'verified or unverified'], col: 3, row: 1 },
      { id: 'answer', label: 'Answer', sub: ['first line names the', 'skill and the data rows'], col: 2, row: 1 },
      { id: 'check', label: 'check-answer.mjs', sub: ['scores the skill choice', 'and the cited row ids'], col: 1, row: 1 },
    ],
    edges: [
      { from: 'question', to: 'pick' },
      { from: 'pick', to: 'step0' },
      { from: 'step0', to: 'table' },
      { from: 'table', to: 'row' },
      { from: 'row', to: 'answer' },
      { from: 'answer', to: 'check' },
    ],
  },
  ckforensics: {
    id: 'ckforensics',
    title: 'ckforensics: from Claude Code session logs to five commands',
    nodes: [
      { id: 'logs', label: 'Session logs', sub: ['~/.claude/projects', '**/*.jsonl'], col: 0, row: 1 },
      { id: 'db', label: 'SQLite', sub: ['parsed on your machine'], col: 1, row: 1 },
      { id: 'summary', label: 'summary · map', sub: ['token use and cost,', 'where the tokens go'], col: 2, row: 0 },
      { id: 'suggest', label: 'suggest', sub: ['skills that were missed'], col: 2, row: 1 },
      { id: 'review', label: 'review · audit', sub: ['keep or revert each hunk,', 'change manifest'], col: 2, row: 2 },
    ],
    edges: [
      { from: 'logs', to: 'db', label: 'parse' },
      { from: 'db', to: 'summary' },
      { from: 'db', to: 'suggest' },
      { from: 'db', to: 'review' },
    ],
  },
}

/** What the sys-skill-pack README says it ran and did not run, kept at its own level of precision. */
export const skillPackLedger = {
  pack: 'sys-skill-pack',
  ran: [
    { value: 32, of: 37, label: 'seeded bugs caught by the regex layer alone', note: 'A regex-only number, not a model result.' },
    { value: 40, of: 111, label: 'verified rows were wrong when re-checked against their source', note: '36.0%. All 40 were downgraded to unverified.', bad: true },
    { value: 18, label: 'PostgreSQL rows executed on PGlite (PostgreSQL 18.6)', note: 'Rows marked ran.' },
  ],
  notRun: [
    { label: 'Behaviour on real Copilot', note: 'Skill choice, finding every bug, not inventing evidence, ignoring planted comments. No numbers yet.' },
    { label: 'T-SQL rows', note: 'Every one is marked not-run.' },
    { label: '80 verified rows', note: 'Not re-checked row by row.' },
  ],
}

export type CareerSector = {
  id: string
  label: string
  company: string
  period: string
}

/** Oldest first, matching the order the track is drawn in. */
export const careerSectors: CareerSector[] = [
  { id: 's1', label: 'S1', company: 'Viettel High Tech', period: 'Jun 2024 – Aug 2024' },
  { id: 's2', label: 'S2', company: 'Tinasoft JSC', period: 'Aug 2024 – Jan 2025' },
  { id: 's3', label: 'S3', company: 'Twendee Limited Software', period: 'Feb 2025 – May 2026' },
]
