import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyAction, createMatch, demoMatch, rematch, tickClock } from '../src/scoring.ts'
import type { Match, NewMatchInput } from '../src/types.ts'

function match(input: Partial<NewMatchInput> = {}): Match {
  return createMatch({
    name: 'Test',
    sport: 'basketball',
    periodMinutes: 12,
    customSteps: [1, 2, 3],
    battingFirst: 0,
    teams: [
      { name: 'Home', color: '#2f80ed', players: [{ name: 'Ada', number: '4' }] },
      { name: 'Away', color: '#eb5757', players: [{ name: 'Bea', number: '8' }] },
    ],
    ...input,
  })
}

function score(current: Match, teamIndex: number, points = 1): Match {
  const team = current.teams[teamIndex]
  return applyAction(current, {
    type: 'score',
    teamId: team.id,
    points,
    playerId: team.players[0]?.id,
  }).match
}

function repeat(current: Match, teamIndex: number, times: number): Match {
  let next = current
  for (let i = 0; i < times; i += 1) next = score(next, teamIndex, 1)
  return next
}

test('basketball scores, fouls, quarters, and undo', () => {
  let current = match()
  const playerId = current.teams[0].players[0].id
  current = applyAction(current, { type: 'score', teamId: current.teams[0].id, points: 2, playerId }).match
  current = applyAction(current, { type: 'score', teamId: current.teams[1].id, points: 3 }).match
  current = applyAction(current, { type: 'foul', teamId: current.teams[0].id }).match
  assert.equal(current.teams[0].score, 2)
  assert.equal(current.teams[0].players[0].points, 2)
  assert.equal(current.teams[1].score, 3)
  assert.equal(current.teams[0].fouls, 1)
  assert.deepEqual(current.teams[0].byPeriod, [2])

  current = applyAction(current, { type: 'next-period' }).match
  assert.equal(current.period, 2)
  assert.equal(current.teams[0].fouls, 0)
  assert.equal(current.clockMs, 12 * 60 * 1000)
  current = score(current, 0, 1)
  assert.deepEqual(current.teams[0].byPeriod, [2, 1])

  const undone = applyAction(current, { type: 'undo' }).match
  assert.equal(undone.teams[0].score, 2)
  assert.equal(undone.period, 2)

  const fresh = match()
  const blocked = applyAction(fresh, { type: 'score', teamId: fresh.teams[0].id, points: -1 })
  assert.equal(blocked.match.teams[0].score, 0)
  assert.match(blocked.message ?? '', /below zero/)
  assert.match(applyAction(match(), { type: 'undo' }).message ?? '', /Nothing/)
})

test('soccer records goals and cards', () => {
  let current = match({ sport: 'soccer', periodMinutes: 45 })
  assert.equal(current.clockMode, 'up')
  current = score(current, 0, 1)
  current = applyAction(current, { type: 'card', teamId: current.teams[1].id, card: 'yellow' }).match
  assert.equal(current.teams[0].score, 1)
  assert.equal(current.teams[0].players[0].points, 1)
  assert.equal(current.teams[1].yellowCards, 1)
  assert.match(current.log.at(-1)?.text ?? '', /Yellow/)
})

test('volleyball needs a two-point margin and a fifth set to 15', () => {
  let current = match({ sport: 'volleyball', periodMinutes: 0 })
  current = repeat(repeat(current, 0, 24), 1, 24)
  current = score(current, 0)
  assert.equal(current.volleyball.sets.length, 0)
  assert.deepEqual(current.volleyball.current, [25, 24])
  current = score(current, 0)
  assert.equal(current.volleyball.sets.length, 1)
  assert.deepEqual(current.volleyball.sets[0], [26, 24])
  assert.equal(current.teams[0].score, 1)

  let fifth = match({ sport: 'volleyball', periodMinutes: 0 })
  for (let set = 0; set < 2; set += 1) fifth = repeat(fifth, 0, 25)
  for (let set = 0; set < 2; set += 1) fifth = repeat(fifth, 1, 25)
  assert.equal(fifth.teams[0].score, 2)
  assert.equal(fifth.teams[1].score, 2)
  fifth = repeat(fifth, 1, 15)
  assert.equal(fifth.status, 'final')
  assert.equal(fifth.winnerId, fifth.teams[1].id)
  assert.deepEqual(fifth.volleyball.sets.at(-1), [0, 15])
  const extra = applyAction(fifth, { type: 'score', teamId: fifth.teams[0].id, points: 1 })
  assert.match(extra.message ?? '', /final|already/)
})

test('badminton wins by two and caps at 30', () => {
  let current = repeat(repeat(match({ sport: 'badminton', periodMinutes: 0 }), 0, 20), 1, 20)
  current = score(current, 0)
  assert.equal(current.badminton.games.length, 0)
  current = score(current, 0)
  assert.deepEqual(current.badminton.games[0], [22, 20])

  let capped = repeat(repeat(match({ sport: 'badminton', periodMinutes: 0 }), 0, 20), 1, 20)
  for (let point = 0; point < 9; point += 1) capped = score(score(capped, 0), 1)
  capped = score(capped, 1)
  assert.equal(capped.status, 'live')
  assert.deepEqual(capped.badminton.games[0], [29, 30])
  capped = repeat(capped, 1, 21)
  capped = repeat(capped, 1, 21)
  assert.equal(capped.status, 'final')
  assert.equal(capped.teams[1].score, 2)
})

test('tennis games, deuce, sets, and tiebreak', () => {
  let current = match({ sport: 'tennis', periodMinutes: 0 })
  current = repeat(current, 0, 3)
  current = repeat(current, 1, 2)
  assert.deepEqual(current.tennis.points, [3, 2])
  current = score(current, 0)
  assert.equal(current.tennis.games[0], 1)
  assert.deepEqual(current.tennis.points, [0, 0])

  let deuce = match({ sport: 'tennis', periodMinutes: 0 })
  deuce = repeat(repeat(deuce, 0, 3), 1, 3)
  deuce = score(deuce, 0)
  assert.equal(deuce.tennis.games[0], 0)
  assert.ok(deuce.tennis.points[0] > deuce.tennis.points[1])
  deuce = score(deuce, 1)
  assert.equal(deuce.tennis.points[0], deuce.tennis.points[1])
  deuce = score(score(deuce, 0), 0)
  assert.equal(deuce.tennis.games[0], 1)

  let set = repeat(match({ sport: 'tennis', periodMinutes: 0 }), 0, 24)
  assert.deepEqual(set.tennis.sets[0], [6, 0])
  assert.equal(set.teams[0].score, 1)
  set = repeat(set, 0, 24)
  assert.equal(set.status, 'final')
  assert.equal(set.winnerId, set.teams[0].id)

  let tiebreak = match({ sport: 'tennis', periodMinutes: 0 })
  tiebreak = repeat(tiebreak, 0, 20)
  tiebreak = repeat(tiebreak, 1, 20)
  tiebreak = repeat(tiebreak, 0, 4)
  tiebreak = repeat(tiebreak, 1, 4)
  assert.equal(tiebreak.tennis.tiebreak, true)
  assert.deepEqual(tiebreak.tennis.games, [6, 6])
  tiebreak = repeat(tiebreak, 0, 7)
  assert.equal(tiebreak.tennis.tiebreak, false)
  assert.deepEqual(tiebreak.tennis.sets[0], [7, 6])
})

test('cricket innings, chase, and all out', () => {
  let current = match({ sport: 'cricket', periodMinutes: 0, battingFirst: 0 })
  const denied = applyAction(current, { type: 'score', teamId: current.teams[1].id, points: 1 })
  assert.match(denied.message ?? '', /batting/)
  current = score(current, 0, 6)
  assert.equal(current.teams[0].score, 6)
  for (let wicket = 0; wicket < 10; wicket += 1) {
    current = applyAction(current, { type: 'wicket', teamId: current.teams[0].id }).match
  }
  assert.equal(current.cricket.innings, 1)
  assert.equal(current.cricket.batting, 1)
  assert.equal(current.cricket.firstInningsRuns, 6)
  assert.equal(current.status, 'live')
  current = score(current, 1, 4)
  current = score(current, 1, 4)
  assert.equal(current.status, 'final')
  assert.equal(current.winnerId, current.teams[1].id)

  let chase = match({ sport: 'cricket', periodMinutes: 0 })
  chase = score(chase, 0, 10)
  chase = applyAction(chase, { type: 'end-innings' }).match
  for (let wicket = 0; wicket < 10; wicket += 1) {
    chase = applyAction(chase, { type: 'wicket', teamId: chase.teams[1].id }).match
  }
  assert.equal(chase.status, 'final')
  assert.equal(chase.winnerId, chase.teams[0].id)

  let tied = match({ sport: 'cricket', periodMinutes: 0 })
  tied = score(tied, 0, 5)
  tied = applyAction(tied, { type: 'end-innings' }).match
  tied = score(tied, 1, 5)
  tied = applyAction(tied, { type: 'finish' }).match
  assert.equal(tied.status, 'final')
  assert.equal(tied.winnerId, null)
})

test('custom teams, clock expiry, demo, and rematch', () => {
  const custom = createMatch({
    name: 'Free for all',
    sport: 'custom',
    periodMinutes: 10,
    customSteps: [5, 1],
    battingFirst: 0,
    teams: [
      { name: 'Red', color: '#eb5757', players: [] },
      { name: 'Blue', color: '#2f80ed', players: [] },
      { name: 'Gold', color: '#f2c94c', players: [] },
    ],
  })
  assert.deepEqual(custom.customSteps, [1, 5])
  const scored = score(custom, 2, 5)
  assert.equal(scored.teams[2].score, 5)

  let clock = match({ periodMinutes: 1 })
  clock = { ...clock, clockMs: 400, clockRunning: true }
  clock = tickClock(clock, 400)
  assert.equal(clock.clockMs, 0)
  assert.equal(clock.clockRunning, false)
  assert.ok(clock.log.some((entry) => entry.text.includes('zero')))

  const demo = demoMatch()
  assert.equal(demo.teams[0].players.length, 3)
  const again = rematch(score(demo, 0, 3))
  assert.equal(again.teams[0].score, 0)
  assert.equal(again.teams[0].players.length, 3)
  assert.notEqual(again.id, demo.id)
})
