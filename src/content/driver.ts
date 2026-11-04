// Single source of truth for hero copy + telemetry.
// English-only content.

export const driver = {
  name: 'Tran Nam Phong',
  nameLines: ['TRAN NAM', 'PHONG'] as const,
  title: 'Frontend Developer | Forward Deployed AI Engineer',
  number: '28',
  location: 'Ha Noi, Vietnam',
  status: 'Available for hire',
  teamBadge: 'React · TypeScript · since 2024',
  email: 'phong.28.retzka@gmail.com',
  phone: '+84 33 534 2816',
  github: 'github.com/phong28zk',
  linkedin: 'linkedin.com/in/phong28zk',
  // Specific, not aphoristic. The hardest work named outright.
  tagline:
    'Frontend engineer turned forward-deployed AI engineer. Two years shipping production interfaces, agent workflows and Web3 surfaces where correctness matters.',
} as const

export type TelemetryStat = {
  id: string
  value: number
  prefix?: string
  suffix?: string
  label: string
}

export const telemetry: TelemetryStat[] = [
  { id: 'years', value: 2, label: 'Years in production' },
  { id: 'builds', value: 6, label: 'Featured products' },
  { id: 'volume', value: 20, prefix: '$', suffix: 'M', label: 'Tx volume, MoneyFi' },
  { id: 'components', value: 45, suffix: '+', label: 'Components shipped' },
]

export const navLinks = [
  { label: 'On Track', href: '/on-track' },
  { label: 'Off Track', href: '/off-track' },
  { label: 'Garage', href: '/garage' },
  { label: 'Contact', href: '/contact' },
] as const
