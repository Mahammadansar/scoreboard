import type { SportId } from './types.ts'

export interface SportInfo {
  id: SportId
  name: string
  mark: string
  summary: string
  rules: string
}

export const SPORTS: SportInfo[] = [
  {
    id: 'basketball',
    name: 'Basketball',
    mark: 'BB',
    summary: 'Quarters · 1, 2, and 3 points',
    rules: 'Four quarters, then overtime. Fouls reset each quarter. Credit a player when you know who scored.',
  },
  {
    id: 'soccer',
    name: 'Soccer',
    mark: 'SC',
    summary: 'Halves · goals and cards',
    rules: 'Two halves on a count-up clock. Add extra time after the second half if you need it.',
  },
  {
    id: 'volleyball',
    name: 'Volleyball',
    mark: 'VB',
    summary: 'Best of 5 sets',
    rules: 'Sets are to 25 and must be won by 2. The fifth set is to 15, also by 2. First to 3 sets wins.',
  },
  {
    id: 'tennis',
    name: 'Tennis',
    mark: 'TN',
    summary: 'Best of 3 sets',
    rules: 'Standard points, games to 6 and win by 2. A tiebreak is played at 6–6. First to 2 sets wins.',
  },
  {
    id: 'badminton',
    name: 'Badminton',
    mark: 'BD',
    summary: 'Best of 3 games',
    rules: 'Games are to 21 and must be won by 2, with a cap at 30. First to 2 games wins.',
  },
  {
    id: 'cricket',
    name: 'Cricket',
    mark: 'CK',
    summary: 'Two innings · runs and wickets',
    rules: 'One side bats, then the other chases. Ten wickets closes an innings. Pass the first innings total to win.',
  },
  {
    id: 'custom',
    name: 'Custom',
    mark: 'CU',
    summary: 'Your teams and point values',
    rules: 'Use this for anything else. Add up to six teams and choose the point buttons.',
  },
]

export const TEAM_COLORS = [
  '#2f80ed',
  '#eb5757',
  '#27ae60',
  '#f2c94c',
  '#bb6bd9',
  '#2d9cdb',
  '#f2994a',
  '#ef5da8',
]

export function sportInfo(sport: SportId): SportInfo {
  return SPORTS.find((item) => item.id === sport) ?? SPORTS[0]
}

export function defaultPeriodMinutes(sport: SportId): number {
  switch (sport) {
    case 'basketball':
      return 12
    case 'soccer':
      return 45
    case 'custom':
      return 10
    default:
      return 0
  }
}

export function periodFieldLabel(sport: SportId): string | null {
  switch (sport) {
    case 'basketball':
      return 'Quarter length (minutes)'
    case 'soccer':
      return 'Half length (minutes)'
    case 'custom':
      return 'Period length in minutes (0 counts up)'
    default:
      return null
  }
}

export function defaultTeamName(sport: SportId, index: number): string {
  if (sport === 'tennis' || sport === 'badminton') return `Player ${index + 1}`
  if (index === 0) return 'Home'
  if (index === 1) return 'Away'
  return `Team ${index + 1}`
}
