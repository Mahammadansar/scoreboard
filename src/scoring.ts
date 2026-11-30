import { TEAM_COLORS } from './sports.ts'
import type {
  Action,
  ActionResult,
  CricketState,
  Match,
  NewMatchInput,
  NewTeamInput,
  Player,
  SportId,
  Team,
} from './types.ts'

export function uid(): string {
  return crypto.randomUUID()
}

function cleanSteps(steps: number[]): number[] {
  const unique = [...new Set(steps.map((step) => Math.round(step)).filter((step) => step > 0 && step <= 99))]
  unique.sort((a, b) => a - b)
  return unique.length > 0 ? unique : [1]
}

function makePlayer(name: string, number: string): Player | null {
  const trimmed = name.trim().slice(0, 40)
  if (!trimmed) return null
  return {
    id: uid(),
    name: trimmed,
    number: number.trim().slice(0, 3),
    points: 0,
  }
}

function makeTeam(input: NewTeamInput, index: number): Team {
  return {
    id: uid(),
    name: input.name.trim().slice(0, 40) || `Team ${index + 1}`,
    color: input.color || TEAM_COLORS[index % TEAM_COLORS.length],
    players: input.players
      .map((player) => makePlayer(player.name, player.number))
      .filter((player): player is Player => player !== null),
    score: 0,
    fouls: 0,
    yellowCards: 0,
    redCards: 0,
    wickets: 0,
    byPeriod: [0],
  }
}

function usesCountdown(sport: SportId, periodLengthMs: number): boolean {
  if (periodLengthMs <= 0) return false
  return sport === 'basketball' || sport === 'custom'
}

export function createMatch(input: NewMatchInput): Match {
  if (input.teams.length < 2) {
    throw new Error('A match needs at least two teams')
  }
  const now = Date.now()
  const minutes = Number.isFinite(input.periodMinutes) ? Math.max(0, Math.round(input.periodMinutes)) : 0
  const periodLengthMs = minutes * 60 * 1000
  const clockMode = usesCountdown(input.sport, periodLengthMs) ? 'down' : 'up'
  const teams = input.teams.slice(0, input.sport === 'custom' ? 6 : 2).map(makeTeam)
  const batting = Math.min(Math.max(input.battingFirst, 0), teams.length - 1)

  return {
    id: uid(),
    name: input.name.trim().slice(0, 60) || 'Untitled match',
    sport: input.sport,
    teams,
    period: 1,
    status: 'live',
    createdAt: now,
    updatedAt: now,
    clockMs: clockMode === 'down' ? periodLengthMs : 0,
    clockRunning: false,
    clockMode,
    periodLengthMs,
    clockSeenAt: now,
    customSteps: cleanSteps(input.customSteps),
    volleyball: { current: [0, 0], sets: [] },
    badminton: { current: [0, 0], games: [] },
    tennis: { points: [0, 0], games: [0, 0], sets: [], tiebreak: false, tiebreakPoints: [0, 0] },
    cricket: {
      batting,
      innings: 0,
      firstInningsRuns: null,
      firstInningsWickets: null,
      complete: false,
    },
    winnerId: null,
    log: [{ id: uid(), at: now, text: 'Match started' }],
    history: [],
  }
}

export function demoMatch(): Match {
  return createMatch({
    name: 'Wolves vs Hawks',
    sport: 'basketball',
    periodMinutes: 12,
    customSteps: [1, 2, 3],
    battingFirst: 0,
    teams: [
      {
        name: 'Wolves',
        color: TEAM_COLORS[0],
        players: [
          { name: 'A. Shah', number: '4' },
          { name: 'L. Ortiz', number: '11' },
          { name: 'M. Chen', number: '23' },
        ],
      },
      {
        name: 'Hawks',
        color: TEAM_COLORS[1],
        players: [
          { name: 'R. Patel', number: '7' },
          { name: 'S. Ibrahim', number: '15' },
          { name: 'K. Novak', number: '32' },
        ],
      },
    ],
  })
}

export function rematch(match: Match): Match {
  return createMatch({
    name: match.name,
    sport: match.sport,
    periodMinutes: Math.round(match.periodLengthMs / 60000),
    customSteps: match.customSteps,
    battingFirst: match.cricket.batting,
    teams: match.teams.map((team) => ({
      name: team.name,
      color: team.color,
      players: team.players.map((player) => ({ name: player.name, number: player.number })),
    })),
  })
}

export function tickClock(match: Match, deltaMs: number): Match {
  if (!match.clockRunning || match.status !== 'live' || deltaMs <= 0) return match
  const seenAt = Date.now()
  if (match.clockMode === 'down') {
    const clockMs = Math.max(0, match.clockMs - deltaMs)
    if (clockMs > 0) return { ...match, clockMs, clockSeenAt: seenAt }
    return {
      ...match,
      clockMs: 0,
      clockRunning: false,
      clockSeenAt: seenAt,
      log: [...match.log, { id: uid(), at: seenAt, text: 'Clock hit zero' }],
    }
  }
  return { ...match, clockMs: match.clockMs + deltaMs, clockSeenAt: seenAt }
}

function snapshotOf(match: Match): Match {
  return structuredClone({ ...match, history: [], log: [] })
}

function commit(
  previous: Match,
  label: string,
  next: Match,
  options?: { teamId?: string; restoreClock?: boolean },
): Match {
  const at = Date.now()
  return {
    ...next,
    updatedAt: at,
    history: [
      ...previous.history,
      {
        label,
        at,
        snapshot: snapshotOf(previous),
        restoreClock: options?.restoreClock ?? false,
      },
    ].slice(-50),
    log: [...previous.log, { id: uid(), at, text: label, teamId: options?.teamId }].slice(-300),
  }
}

function replaceTeam(match: Match, teamId: string, team: Team): Match {
  return { ...match, teams: match.teams.map((item) => (item.id === teamId ? team : item)) }
}

function findTeam(match: Match, teamId: string): Team | undefined {
  return match.teams.find((team) => team.id === teamId)
}

function credit(team: Team, playerId: string | undefined, amount: number): Player[] {
  if (!playerId || amount <= 0) return team.players
  if (!team.players.some((player) => player.id === playerId)) return team.players
  return team.players.map((player) =>
    player.id === playerId ? { ...player, points: player.points + amount } : player,
  )
}

function addPeriodPoints(team: Team, period: number, points: number): number[] {
  const byPeriod = team.byPeriod.slice()
  const index = Math.max(0, period - 1)
  while (byPeriod.length <= index) byPeriod.push(0)
  byPeriod[index] += points
  return byPeriod
}

function who(team: Team, playerId?: string): string {
  const player = playerId ? team.players.find((item) => item.id === playerId) : undefined
  return player ? `${player.name} · ${team.name}` : team.name
}

function pairWins(pairs: Array<[number, number]>): [number, number] {
  let left = 0
  let right = 0
  for (const pair of pairs) {
    if (pair[0] > pair[1]) left += 1
    else if (pair[1] > pair[0]) right += 1
  }
  return [left, right]
}

function applySetScores(match: Match, wins: [number, number], scorer: number, playerId?: string): Team[] {
  return match.teams.map((team, index) => {
    if (index > 1) return team
    return {
      ...team,
      score: wins[index] ?? 0,
      players: index === scorer ? credit(team, playerId, 1) : team.players,
    }
  })
}

function outcome(match: Match, wins: [number, number], needed: number): { status: Match['status']; winnerId: string | null } {
  if (wins[0] >= needed) return { status: 'final', winnerId: match.teams[0]?.id ?? null }
  if (wins[1] >= needed) return { status: 'final', winnerId: match.teams[1]?.id ?? null }
  return { status: 'live', winnerId: null }
}

function scorePoints(match: Match, teamId: string, points: number, playerId?: string): ActionResult {
  const team = findTeam(match, teamId)
  if (!team) return { match, message: 'Team not found' }
  if (team.score + points < 0) return { match, message: 'Score cannot go below zero' }
  const updated: Team = {
    ...team,
    score: team.score + points,
    byPeriod: addPeriodPoints(team, match.period, points),
    players: points > 0 ? credit(team, playerId, points) : team.players,
  }
  const noun = match.sport === 'soccer' && points > 0 ? 'Goal' : points > 0 ? `+${points}` : `${points}`
  const next = replaceTeam(match, team.id, updated)
  return { match: commit(match, `${noun} · ${who(updated, playerId)}`, next, { teamId }) }
}

function scoreRace(
  match: Match,
  teamId: string,
  playerId: string | undefined,
  kind: 'volleyball' | 'badminton',
): ActionResult {
  if (match.teams.length < 2) return { match, message: 'This game needs two teams' }
  const index = match.teams.findIndex((team) => team.id === teamId)
  if (index !== 0 && index !== 1) return { match, message: 'Choose one of the two teams' }
  const done =
    kind === 'volleyball'
      ? match.volleyball.sets.map((pair): [number, number] => [pair[0], pair[1]])
      : match.badminton.games.map((pair): [number, number] => [pair[0], pair[1]])
  const current: [number, number] =
    kind === 'volleyball'
      ? [match.volleyball.current[0], match.volleyball.current[1]]
      : [match.badminton.current[0], match.badminton.current[1]]
  const wins = pairWins(done)
  const needed = kind === 'volleyball' ? 3 : 2
  if (wins[0] >= needed || wins[1] >= needed) return { match, message: 'This match is already won' }

  current[index] += 1
  const cap = kind === 'badminton' ? 30 : null
  const target = kind === 'volleyball' && wins[0] === 2 && wins[1] === 2 ? 15 : kind === 'volleyball' ? 25 : 21
  const hi = Math.max(current[0], current[1])
  const lead = Math.abs(current[0] - current[1])
  const chunkWon = (cap !== null && hi >= cap) || (hi >= target && lead >= 2)
  let finished = done
  let nextCurrent: [number, number] = current
  const team = match.teams[index]
  let label = `Point · ${who(team, playerId)}`

  if (chunkWon) {
    finished = [...done, [current[0], current[1]]]
    nextCurrent = [0, 0]
    const chunkWinner = current[0] === current[1] ? index : current[0] > current[1] ? 0 : 1
    const word = kind === 'volleyball' ? 'Set' : 'Game'
    label = `${word} · ${match.teams[chunkWinner].name} ${current[0]}–${current[1]}`
    const nextWins = pairWins(finished)
    if (nextWins[chunkWinner] >= needed) label = `${label} · ${match.teams[chunkWinner].name} win the match`
  }

  const nextWins = pairWins(finished)
  const result = outcome(match, nextWins, needed)
  const next: Match = {
    ...match,
    teams: applySetScores(match, nextWins, index, playerId),
    status: result.status,
    winnerId: result.winnerId,
    clockRunning: result.status === 'final' ? false : match.clockRunning,
    volleyball: kind === 'volleyball' ? { current: nextCurrent, sets: finished } : match.volleyball,
    badminton: kind === 'badminton' ? { current: nextCurrent, games: finished } : match.badminton,
  }
  return { match: commit(match, label, next, { teamId }) }
}

function scoreTennis(match: Match, teamId: string, playerId?: string): ActionResult {
  if (match.teams.length < 2) return { match, message: 'Tennis needs two sides' }
  const index = match.teams.findIndex((team) => team.id === teamId)
  if (index !== 0 && index !== 1) return { match, message: 'Choose one of the two sides' }
  const setWins = pairWins(match.tennis.sets)
  if (setWins[0] >= 2 || setWins[1] >= 2) return { match, message: 'This match is already won' }

  let points: [number, number] = [match.tennis.points[0], match.tennis.points[1]]
  let games: [number, number] = [match.tennis.games[0], match.tennis.games[1]]
  let sets = match.tennis.sets.map((set): [number, number] => [set[0], set[1]])
  let tiebreak = match.tennis.tiebreak
  let tiebreakPoints: [number, number] = [match.tennis.tiebreakPoints[0], match.tennis.tiebreakPoints[1]]
  const team = match.teams[index]
  let label = `Point · ${who(team, playerId)}`

  if (tiebreak) {
    tiebreakPoints[index] += 1
    const hi = Math.max(tiebreakPoints[0], tiebreakPoints[1])
    const lead = Math.abs(tiebreakPoints[0] - tiebreakPoints[1])
    if (hi >= 7 && lead >= 2) {
      const winner = tiebreakPoints[0] > tiebreakPoints[1] ? 0 : 1
      const setScore: [number, number] = winner === 0 ? [7, 6] : [6, 7]
      sets = [...sets, setScore]
      games = [0, 0]
      points = [0, 0]
      tiebreak = false
      tiebreakPoints = [0, 0]
      label = `Tiebreak · ${match.teams[winner].name} ${setScore[0]}–${setScore[1]}`
      if (pairWins(sets)[winner] >= 2) label = `${label} · ${match.teams[winner].name} win the match`
    } else {
      label = `Tiebreak point · ${who(team, playerId)}`
    }
  } else {
    points[index] += 1
    const hi = Math.max(points[0], points[1])
    const lead = Math.abs(points[0] - points[1])
    if (hi >= 4 && lead >= 2) {
      games[index] += 1
      points = [0, 0]
      label = `Game · ${who(team, playerId)}`
      if (games[0] === 6 && games[1] === 6) {
        tiebreak = true
        label = `${label} · tiebreak`
      } else if ((games[0] >= 6 || games[1] >= 6) && Math.abs(games[0] - games[1]) >= 2) {
        const setWinner = games[0] > games[1] ? 0 : 1
        const setScore: [number, number] = [games[0], games[1]]
        sets = [...sets, setScore]
        label = `Set · ${match.teams[setWinner].name} ${setScore[0]}–${setScore[1]}`
        games = [0, 0]
        if (pairWins(sets)[setWinner] >= 2) label = `${label} · ${match.teams[setWinner].name} win the match`
      }
    } else if (points[0] >= 3 && points[1] >= 3 && points[0] === points[1]) {
      label = 'Deuce'
    } else if (points[0] >= 3 && points[1] >= 3) {
      label = `Advantage · ${match.teams[points[0] > points[1] ? 0 : 1].name}`
    }
  }

  const wins = pairWins(sets)
  const result = outcome(match, wins, 2)
  const next: Match = {
    ...match,
    teams: applySetScores(match, wins, index, playerId),
    status: result.status,
    winnerId: result.winnerId,
    clockRunning: result.status === 'final' ? false : match.clockRunning,
    tennis: { points, games, sets, tiebreak, tiebreakPoints },
  }
  return { match: commit(match, label, next, { teamId }) }
}

function closeFirstInnings(match: Match): Match {
  const bat = match.cricket.batting
  const team = match.teams[bat]
  const cricket: CricketState = {
    batting: bat === 0 ? 1 : 0,
    innings: 1,
    firstInningsRuns: team?.score ?? 0,
    firstInningsWickets: team?.wickets ?? 0,
    complete: false,
  }
  return { ...match, cricket }
}

function closeChase(match: Match): Match {
  const bat = match.cricket.batting
  const first = match.cricket.firstInningsRuns ?? 0
  const second = match.teams[bat]
  const other = match.teams[bat === 0 ? 1 : 0]
  let winnerId: string | null = null
  if (second && other) {
    if (second.score > first) winnerId = second.id
    else if (second.score < first) winnerId = other.id
  }
  return {
    ...match,
    status: 'final',
    winnerId,
    clockRunning: false,
    cricket: { ...match.cricket, complete: true },
  }
}

function scoreCricket(match: Match, teamId: string, points: number, playerId?: string): ActionResult {
  if (points <= 0) return { match, message: 'Choose a positive number of runs' }
  if (match.cricket.complete) return { match, message: 'This innings is over' }
  const batting = match.teams[match.cricket.batting]
  if (!batting || batting.id !== teamId) return { match, message: 'Only the batting side can score runs' }
  const updated: Team = {
    ...batting,
    score: batting.score + points,
    players: credit(batting, playerId, points),
    byPeriod: addPeriodPoints(batting, match.cricket.innings + 1, points),
  }
  let next = replaceTeam(match, batting.id, updated)
  const first = match.cricket.firstInningsRuns
  if (match.cricket.innings >= 1 && first !== null && updated.score > first) {
    next = closeChase(next)
    return {
      match: commit(match, `+${points} · ${who(updated, playerId)} · target reached`, next, { teamId, restoreClock: true }),
    }
  }
  return { match: commit(match, `+${points} · ${who(updated, playerId)}`, next, { teamId }) }
}

function takeWicket(match: Match, teamId: string): ActionResult {
  if (match.cricket.complete) return { match, message: 'This innings is over' }
  const batting = match.teams[match.cricket.batting]
  if (!batting || batting.id !== teamId) return { match, message: 'Only the batting side can lose a wicket' }
  const updated: Team = { ...batting, wickets: batting.wickets + 1 }
  const bumped = replaceTeam(match, batting.id, updated)
  if (updated.wickets >= 10) {
    const closed = match.cricket.innings >= 1 ? closeChase(bumped) : closeFirstInnings(bumped)
    const label =
      closed.status === 'final'
        ? `All out · ${updated.name} ${updated.score}/${updated.wickets}`
        : `All out · ${updated.name} ${updated.score}/${updated.wickets} · innings closed`
    return { match: commit(match, label, closed, { teamId, restoreClock: closed.status === 'final' }) }
  }
  return {
    match: commit(match, `Wicket · ${updated.name} ${updated.score}/${updated.wickets}`, bumped, { teamId }),
  }
}

function endInnings(match: Match): ActionResult {
  if (match.sport !== 'cricket') return { match, message: 'Innings are only used in cricket' }
  if (match.cricket.complete || match.cricket.innings > 0) {
    return { match, message: 'Close the chase with Finish, or keep scoring until the target or ten wickets' }
  }
  const batting = match.teams[match.cricket.batting]
  const next = closeFirstInnings(match)
  const label = `Innings closed · ${batting?.name ?? 'Side'} ${batting?.score ?? 0}/${batting?.wickets ?? 0}`
  return { match: commit(match, label, next, { teamId: batting?.id }) }
}

function setBatting(match: Match, teamId: string): ActionResult {
  if (match.sport !== 'cricket') return { match, message: 'Batting order is only used in cricket' }
  if (match.cricket.innings > 0 || match.cricket.complete) {
    return { match, message: 'The first innings has already started' }
  }
  if (match.teams.some((team) => team.score > 0 || team.wickets > 0)) {
    return { match, message: 'You can only switch the batting side before the first ball' }
  }
  const index = match.teams.findIndex((team) => team.id === teamId)
  if (index < 0) return { match, message: 'Team not found' }
  if (index === match.cricket.batting) return { match }
  const next: Match = { ...match, cricket: { ...match.cricket, batting: index } }
  return { match: commit(match, `${match.teams[index].name} bat first`, next, { teamId }) }
}

function nextPeriod(match: Match): ActionResult {
  if (match.sport !== 'basketball' && match.sport !== 'soccer' && match.sport !== 'custom') {
    return { match, message: 'Games and sets advance when a point wins them' }
  }
  const period = match.period + 1
  const teams = match.teams.map((team) => {
    const byPeriod = team.byPeriod.slice()
    while (byPeriod.length < period) byPeriod.push(0)
    return { ...team, fouls: 0, byPeriod }
  })
  const label =
    match.sport === 'basketball'
      ? period <= 4
        ? `Quarter ${period}`
        : `Overtime ${period - 4}`
      : match.sport === 'soccer'
        ? period === 2
          ? 'Second half'
          : `Extra time ${period - 2}`
        : `Period ${period}`
  const next: Match = {
    ...match,
    period,
    teams,
    clockMs: match.clockMode === 'down' ? match.periodLengthMs : 0,
    clockRunning: false,
  }
  return { match: commit(match, label, next, { restoreClock: true }) }
}

function finishMatch(match: Match): ActionResult {
  if (match.status === 'final') return { match, message: 'This match is already final' }
  const winnerId = decideWinner(match)
  const winner = match.teams.find((team) => team.id === winnerId)
  const label = winner
    ? `Final · ${winner.name} win`
    : match.sport === 'cricket' && match.cricket.innings === 0
      ? 'Final · no result'
      : 'Final · tie'
  const next: Match = {
    ...match,
    status: 'final',
    winnerId,
    clockRunning: false,
    cricket: match.sport === 'cricket' ? { ...match.cricket, complete: true } : match.cricket,
  }
  return { match: commit(match, label, next, { teamId: winnerId ?? undefined, restoreClock: true }) }
}

function decideWinner(match: Match): string | null {
  if (match.sport === 'cricket') {
    if (match.cricket.innings === 0 && match.cricket.firstInningsRuns === null) return null
    if (match.cricket.firstInningsRuns !== null && match.cricket.innings >= 1) {
      const bat = match.cricket.batting
      const chase = match.teams[bat]
      const other = match.teams[bat === 0 ? 1 : 0]
      const first = match.cricket.firstInningsRuns
      if (!chase || !other) return null
      if (chase.score > first) return chase.id
      if (chase.score < first) return other.id
      return null
    }
  }
  let best = -Infinity
  let winnerId: string | null = null
  let tie = false
  for (const team of match.teams) {
    if (team.score > best) {
      best = team.score
      winnerId = team.id
      tie = false
    } else if (team.score === best) {
      tie = true
    }
  }
  return tie ? null : winnerId
}

function undo(match: Match): ActionResult {
  const prior = match.history[match.history.length - 1]
  if (!prior) return { match, message: 'Nothing to undo' }
  const restored: Match = {
    ...prior.snapshot,
    history: match.history.slice(0, -1),
    log: [...match.log, { id: uid(), at: Date.now(), text: `Undid: ${prior.label}` }],
    updatedAt: Date.now(),
    clockSeenAt: Date.now(),
  }
  if (!prior.restoreClock) {
    restored.clockMs = match.clockMs
    restored.clockRunning = match.clockRunning
    restored.clockMode = match.clockMode
    restored.periodLengthMs = match.periodLengthMs
  }
  return { match: restored }
}

function rejectFinal(match: Match): ActionResult | null {
  if (match.status === 'final') return { match, message: 'This match is already final' }
  return null
}

export function applyAction(match: Match, action: Action): ActionResult {
  switch (action.type) {
    case 'undo':
      return undo(match)
    case 'rename-match': {
      const name = action.name.trim().slice(0, 60)
      if (!name) return { match, message: 'Enter a match name' }
      if (name === match.name) return { match }
      return { match: commit(match, `Renamed match to ${name}`, { ...match, name }) }
    }
    case 'rename-team': {
      const team = findTeam(match, action.teamId)
      if (!team) return { match, message: 'Team not found' }
      const name = action.name.trim().slice(0, 40)
      if (!name) return { match, message: 'Enter a team name' }
      if (name === team.name) return { match }
      return {
        match: commit(match, `Renamed ${team.name} to ${name}`, replaceTeam(match, team.id, { ...team, name }), {
          teamId: team.id,
        }),
      }
    }
    case 'set-color': {
      const team = findTeam(match, action.teamId)
      if (!team) return { match, message: 'Team not found' }
      if (team.color === action.color) return { match }
      return { match: { ...replaceTeam(match, team.id, { ...team, color: action.color }), updatedAt: Date.now() } }
    }
    case 'add-player': {
      const team = findTeam(match, action.teamId)
      if (!team) return { match, message: 'Team not found' }
      const player = makePlayer(action.name, action.number)
      if (!player) return { match, message: 'Enter a player name' }
      const number = player.number ? ` #${player.number}` : ''
      const next = replaceTeam(match, team.id, { ...team, players: [...team.players, player] })
      return { match: commit(match, `Added ${player.name}${number} · ${team.name}`, next, { teamId: team.id }) }
    }
    case 'remove-player': {
      const team = findTeam(match, action.teamId)
      if (!team) return { match, message: 'Team not found' }
      const player = team.players.find((item) => item.id === action.playerId)
      if (!player) return { match, message: 'Player not found' }
      const next = replaceTeam(match, team.id, {
        ...team,
        players: team.players.filter((item) => item.id !== player.id),
      })
      return { match: commit(match, `Removed ${player.name} · ${team.name}`, next, { teamId: team.id }) }
    }
    case 'rename-player': {
      const team = findTeam(match, action.teamId)
      if (!team) return { match, message: 'Team not found' }
      const player = team.players.find((item) => item.id === action.playerId)
      if (!player) return { match, message: 'Player not found' }
      const name = action.name.trim().slice(0, 40)
      if (!name) return { match, message: 'Enter a player name' }
      const number = action.number.trim().slice(0, 3)
      if (name === player.name && number === player.number) return { match }
      const players = team.players.map((item) => (item.id === player.id ? { ...item, name, number } : item))
      const next = replaceTeam(match, team.id, { ...team, players })
      return { match: commit(match, `Updated ${name} · ${team.name}`, next, { teamId: team.id }) }
    }
    case 'clock-toggle': {
      const blocked = rejectFinal(match)
      if (blocked) return blocked
      if (match.clockMode === 'down' && match.clockMs <= 0 && !match.clockRunning) {
        return { match, message: 'Reset the clock before starting it again' }
      }
      return { match: { ...match, clockRunning: !match.clockRunning, clockSeenAt: Date.now() } }
    }
    case 'clock-reset': {
      const blocked = rejectFinal(match)
      if (blocked) return blocked
      return {
        match: {
          ...match,
          clockMs: match.clockMode === 'down' ? match.periodLengthMs : 0,
          clockRunning: false,
          clockSeenAt: Date.now(),
        },
      }
    }
    case 'finish':
      return finishMatch(match)
    case 'next-period': {
      const blocked = rejectFinal(match)
      if (blocked) return blocked
      return nextPeriod(match)
    }
    case 'end-innings': {
      const blocked = rejectFinal(match)
      if (blocked) return blocked
      return endInnings(match)
    }
    case 'set-batting': {
      const blocked = rejectFinal(match)
      if (blocked) return blocked
      return setBatting(match, action.teamId)
    }
    case 'foul': {
      const blocked = rejectFinal(match)
      if (blocked) return blocked
      const team = findTeam(match, action.teamId)
      if (!team) return { match, message: 'Team not found' }
      const updated = { ...team, fouls: team.fouls + 1 }
      return {
        match: commit(match, `Foul · ${team.name} (${updated.fouls})`, replaceTeam(match, team.id, updated), {
          teamId: team.id,
        }),
      }
    }
    case 'card': {
      const blocked = rejectFinal(match)
      if (blocked) return blocked
      const team = findTeam(match, action.teamId)
      if (!team) return { match, message: 'Team not found' }
      const updated =
        action.card === 'yellow'
          ? { ...team, yellowCards: team.yellowCards + 1 }
          : { ...team, redCards: team.redCards + 1 }
      const name = action.card === 'yellow' ? 'Yellow card' : 'Red card'
      return { match: commit(match, `${name} · ${team.name}`, replaceTeam(match, team.id, updated), { teamId: team.id }) }
    }
    case 'wicket': {
      const blocked = rejectFinal(match)
      if (blocked) return blocked
      return takeWicket(match, action.teamId)
    }
    case 'score': {
      const blocked = rejectFinal(match)
      if (blocked) return blocked
      const points = Math.round(action.points)
      switch (match.sport) {
        case 'volleyball':
          return scoreRace(match, action.teamId, action.playerId, 'volleyball')
        case 'badminton':
          return scoreRace(match, action.teamId, action.playerId, 'badminton')
        case 'tennis':
          return scoreTennis(match, action.teamId, action.playerId)
        case 'cricket':
          return scoreCricket(match, action.teamId, points, action.playerId)
        default:
          if (points === 0) return { match, message: 'Choose a point value' }
          return scorePoints(match, action.teamId, points, action.playerId)
      }
    }
    default:
      return { match, message: 'That action is not available' }
  }
}
