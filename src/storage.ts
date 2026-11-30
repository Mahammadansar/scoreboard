import { tickClock } from './scoring.ts'
import type { Match } from './types.ts'

const MATCHES_KEY = 'scoreboard.matches.v1'
const OPEN_KEY = 'scoreboard.open.v1'

function isMatch(value: unknown): value is Match {
  if (!value || typeof value !== 'object') return false
  const match = value as Partial<Match>
  return (
    typeof match.id === 'string' &&
    typeof match.sport === 'string' &&
    Array.isArray(match.teams) &&
    Array.isArray(match.log) &&
    Array.isArray(match.history) &&
    !!match.volleyball &&
    !!match.badminton &&
    !!match.tennis &&
    !!match.cricket
  )
}

function catchUp(match: Match): Match {
  if (!match.clockRunning || match.status !== 'live') return match
  const seen = match.clockSeenAt || match.updatedAt
  const delta = Date.now() - seen
  if (delta < 500) return match
  return tickClock(match, delta)
}

export function loadMatches(): Match[] {
  try {
    const raw = localStorage.getItem(MATCHES_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isMatch).map(catchUp)
  } catch {
    return []
  }
}

export function saveMatches(matches: Match[]): void {
  try {
    localStorage.setItem(MATCHES_KEY, JSON.stringify(matches))
  } catch {
    // A full or blocked browser store should not stop the live board.
  }
}

export function loadOpenMatchId(): string | null {
  try {
    const id = sessionStorage.getItem(OPEN_KEY)
    return id || null
  } catch {
    return null
  }
}

export function saveOpenMatchId(id: string | null): void {
  try {
    if (id) sessionStorage.setItem(OPEN_KEY, id)
    else sessionStorage.removeItem(OPEN_KEY)
  } catch {
    // Session storage can be unavailable in private modes.
  }
}
