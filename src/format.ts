import type { Match, SportId, TennisState } from './types.ts'
import { sportInfo } from './sports.ts'

export function sportName(sport: SportId): string {
  return sportInfo(sport).name
}

export function formatClock(ms: number, mode: 'up' | 'down'): string {
  const safe = Math.max(0, ms)
  const seconds = mode === 'down' ? Math.ceil(safe / 1000) : Math.floor(safe / 1000)
  const minutes = Math.floor(seconds / 60)
  const remain = seconds % 60
  return `${minutes}:${remain.toString().padStart(2, '0')}`
}

export function formatTime(at: number): string {
  return new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function timeAgo(at: number): string {
  const seconds = Math.max(0, Math.round((Date.now() - at) / 1000))
  if (seconds < 10) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.round(hours / 24)}d ago`
}

export function periodLabel(match: Match): string {
  if (match.status === 'final') return 'Final'
  switch (match.sport) {
    case 'basketball':
      return match.period <= 4 ? `Q${match.period}` : `OT${match.period - 4}`
    case 'soccer':
      if (match.period === 1) return '1st half'
      if (match.period === 2) return '2nd half'
      return `ET ${match.period - 2}`
    case 'volleyball':
      return `Set ${match.volleyball.sets.length + 1}`
    case 'badminton':
      return `Game ${match.badminton.games.length + 1}`
    case 'tennis':
      return match.tennis.tiebreak
        ? `Set ${match.tennis.sets.length + 1} tiebreak`
        : `Set ${match.tennis.sets.length + 1}`
    case 'cricket':
      return match.cricket.innings === 0 ? '1st innings' : '2nd innings'
    default:
      return `Period ${match.period}`
  }
}

export function nextPeriodLabel(match: Match): string | null {
  if (match.status === 'final') return null
  if (match.sport === 'basketball') return match.period < 4 ? 'Next quarter' : 'Overtime'
  if (match.sport === 'soccer') return match.period === 1 ? 'Second half' : 'Extra time'
  if (match.sport === 'custom') return 'Next period'
  return null
}

export function tennisPointLabel(state: TennisState, index: number): string {
  if (state.tiebreak) return String(state.tiebreakPoints[index] ?? 0)
  const own = state.points[index] ?? 0
  const other = state.points[index === 0 ? 1 : 0] ?? 0
  if (own >= 3 && other >= 3) {
    if (own === other) return '40'
    return own > other ? 'Ad' : '40'
  }
  return ['0', '15', '30', '40'][Math.min(own, 3)] ?? '40'
}

export function teamScoreText(match: Match, index: number): string {
  const team = match.teams[index]
  if (!team) return '0'
  if (match.sport === 'cricket') return `${team.score}/${team.wickets}`
  return String(team.score)
}

export function teamMeta(match: Match, index: number): string {
  const team = match.teams[index]
  if (!team) return ''
  switch (match.sport) {
    case 'basketball':
      return `Fouls ${team.fouls}`
    case 'soccer':
      return `${team.yellowCards} yellow · ${team.redCards} red`
    case 'volleyball':
      return match.status === 'final' ? 'Sets won' : `This set ${match.volleyball.current[index] ?? 0}`
    case 'badminton':
      return match.status === 'final' ? 'Games won' : `This game ${match.badminton.current[index] ?? 0}`
    case 'tennis':
      if (match.status === 'final') return 'Sets won'
      if (match.tennis.tiebreak) return `Tiebreak ${match.tennis.tiebreakPoints[index] ?? 0}`
      return `${tennisPointLabel(match.tennis, index)} · ${match.tennis.games[index] ?? 0} games`
    case 'cricket':
      if (match.status === 'final' || match.cricket.complete) return 'Innings'
      return match.cricket.batting === index ? 'Batting' : 'Fielding'
    default:
      return 'Score'
  }
}

export interface CenterInfo {
  kicker: string
  primary: string
  detail: string
}

function joinedPairs(pairs: Array<[number, number]>): string {
  if (pairs.length === 0) return 'No completed games yet'
  return pairs.map((pair) => `${pair[0]}–${pair[1]}`).join('   ')
}

export function centerInfo(match: Match): CenterInfo | null {
  if (match.teams.length !== 2) return null
  if (match.sport === 'volleyball') {
    const sets = match.volleyball.sets
    if (match.status === 'final' && sets.length > 0) {
      return {
        kicker: 'Final',
        primary: `${match.teams[0].score} – ${match.teams[1].score}`,
        detail: joinedPairs(sets),
      }
    }
    return {
      kicker: periodLabel(match),
      primary: `${match.volleyball.current[0]} – ${match.volleyball.current[1]}`,
      detail: sets.length > 0 ? joinedPairs(sets) : 'Race to 25, win by 2',
    }
  }
  if (match.sport === 'badminton') {
    const games = match.badminton.games
    if (match.status === 'final' && games.length > 0) {
      return {
        kicker: 'Final',
        primary: `${match.teams[0].score} – ${match.teams[1].score}`,
        detail: joinedPairs(games),
      }
    }
    return {
      kicker: periodLabel(match),
      primary: `${match.badminton.current[0]} – ${match.badminton.current[1]}`,
      detail: games.length > 0 ? joinedPairs(games) : 'Race to 21, win by 2',
    }
  }
  if (match.sport === 'tennis') {
    const sets = match.tennis.sets
    if (match.status === 'final') {
      return { kicker: 'Final', primary: `${match.teams[0].score} – ${match.teams[1].score}`, detail: joinedPairs(sets) }
    }
    if (match.tennis.tiebreak) {
      return {
        kicker: 'Tiebreak',
        primary: `${match.tennis.tiebreakPoints[0]} – ${match.tennis.tiebreakPoints[1]}`,
        detail: `Games 6–6 · ${joinedPairs(sets)}`,
      }
    }
    return {
      kicker: periodLabel(match),
      primary: `${tennisPointLabel(match.tennis, 0)} – ${tennisPointLabel(match.tennis, 1)}`,
      detail: `Games ${match.tennis.games[0]}–${match.tennis.games[1]}${sets.length ? ` · ${joinedPairs(sets)}` : ''}`,
    }
  }
  if (match.sport === 'cricket') {
    const bat = match.teams[match.cricket.batting]
    if (match.cricket.innings === 0 || match.cricket.firstInningsRuns === null) {
      return { kicker: '1st innings', primary: bat?.name ?? 'Batting', detail: 'The other side fields' }
    }
    const target = match.cricket.firstInningsRuns + 1
    const need = bat ? target - bat.score : target
    return {
      kicker: '2nd innings',
      primary: `Target ${target}`,
      detail: need > 0 ? `${need} to win` : 'Target reached',
    }
  }
  const periodIndex = Math.max(0, match.period - 1)
  const left = match.teams[0].byPeriod[periodIndex] ?? 0
  const right = match.teams[1].byPeriod[periodIndex] ?? 0
  return {
    kicker: periodLabel(match),
    primary: `${left} – ${right}`,
    detail: 'This period',
  }
}

export function matchSummary(match: Match): string {
  if (match.sport === 'cricket') return match.teams.map((team) => `${team.score}/${team.wickets}`).join('  –  ')
  return match.teams.map((team) => String(team.score)).join('  –  ')
}

export function resultText(match: Match): string | null {
  if (match.status !== 'final') return null
  const winner = match.teams.find((team) => team.id === match.winnerId)
  if (winner) return `${winner.name} win`
  if (match.sport === 'cricket' && match.cricket.innings === 0) return 'No result'
  return 'Tie'
}

export function pointsUnit(sport: SportId): string {
  switch (sport) {
    case 'soccer':
      return 'goals'
    case 'cricket':
      return 'runs'
    default:
      return 'pts'
  }
}

export interface ScorerRow {
  id: string
  name: string
  team: string
  color: string
  points: number
}

export function topScorers(match: Match): ScorerRow[] {
  const rows: ScorerRow[] = []
  for (const team of match.teams) {
    for (const player of team.players) {
      if (player.points > 0) {
        rows.push({ id: player.id, name: player.name, team: team.name, color: team.color, points: player.points })
      }
    }
  }
  return rows.sort((a, b) => b.points - a.points).slice(0, 8)
}
