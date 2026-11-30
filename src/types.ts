export type SportId =
  | 'basketball'
  | 'soccer'
  | 'volleyball'
  | 'tennis'
  | 'badminton'
  | 'cricket'
  | 'custom'

export type MatchStatus = 'live' | 'final'
export type ClockMode = 'up' | 'down'

export interface Player {
  id: string
  name: string
  number: string
  points: number
}

export interface Team {
  id: string
  name: string
  color: string
  players: Player[]
  score: number
  fouls: number
  yellowCards: number
  redCards: number
  wickets: number
  byPeriod: number[]
}

export interface LogEntry {
  id: string
  at: number
  text: string
  teamId?: string
}

export interface VolleyballState {
  current: [number, number]
  sets: Array<[number, number]>
}

export interface BadmintonState {
  current: [number, number]
  games: Array<[number, number]>
}

export interface TennisState {
  points: [number, number]
  games: [number, number]
  sets: Array<[number, number]>
  tiebreak: boolean
  tiebreakPoints: [number, number]
}

export interface CricketState {
  batting: number
  innings: number
  firstInningsRuns: number | null
  firstInningsWickets: number | null
  complete: boolean
}

export interface HistoryEntry {
  label: string
  at: number
  snapshot: Match
  restoreClock: boolean
}

export interface Match {
  id: string
  name: string
  sport: SportId
  teams: Team[]
  period: number
  status: MatchStatus
  createdAt: number
  updatedAt: number
  clockMs: number
  clockRunning: boolean
  clockMode: ClockMode
  periodLengthMs: number
  clockSeenAt: number
  customSteps: number[]
  volleyball: VolleyballState
  badminton: BadmintonState
  tennis: TennisState
  cricket: CricketState
  winnerId: string | null
  log: LogEntry[]
  history: HistoryEntry[]
}

export interface NewTeamInput {
  name: string
  color: string
  players: Array<{ name: string; number: string }>
}

export interface NewMatchInput {
  name: string
  sport: SportId
  teams: NewTeamInput[]
  periodMinutes: number
  customSteps: number[]
  battingFirst: number
}

export type Action =
  | { type: 'score'; teamId: string; points: number; playerId?: string }
  | { type: 'foul'; teamId: string }
  | { type: 'card'; teamId: string; card: 'yellow' | 'red' }
  | { type: 'wicket'; teamId: string }
  | { type: 'next-period' }
  | { type: 'end-innings' }
  | { type: 'set-batting'; teamId: string }
  | { type: 'add-player'; teamId: string; name: string; number: string }
  | { type: 'remove-player'; teamId: string; playerId: string }
  | { type: 'rename-player'; teamId: string; playerId: string; name: string; number: string }
  | { type: 'rename-team'; teamId: string; name: string }
  | { type: 'set-color'; teamId: string; color: string }
  | { type: 'rename-match'; name: string }
  | { type: 'clock-toggle' }
  | { type: 'clock-reset' }
  | { type: 'finish' }
  | { type: 'undo' }

export interface ActionResult {
  match: Match
  message?: string
}
