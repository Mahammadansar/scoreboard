import { useEffect, useState, type CSSProperties } from 'react'
import { applyAction } from '../scoring.ts'
import {
  centerInfo,
  formatClock,
  formatTime,
  nextPeriodLabel,
  periodLabel,
  pointsUnit,
  resultText,
  sportName,
  teamMeta,
  teamScoreText,
  topScorers,
} from '../format.ts'
import { TEAM_COLORS } from '../sports.ts'
import type { Action, Match, Player, Team } from '../types.ts'

function useDraft(value: string): [string, (next: string) => void] {
  const [draft, setDraft] = useState(value)
  const [source, setSource] = useState(value)
  if (value !== source) {
    setSource(value)
    setDraft(value)
  }
  return [draft, setDraft]
}

interface LiveScreenProps {
  match: Match
  onUpdate: (recipe: (match: Match) => Match) => void
  onBack: () => void
  onPresent: () => void
  onRematch: () => void
}

export function LiveScreen({ match, onUpdate, onBack, onPresent, onRematch }: LiveScreenProps) {
  const [notice, setNotice] = useState<{ id: number; text: string } | null>(null)
  const [selected, setSelected] = useState<Record<string, string>>({})
  const [confirmFinish, setConfirmFinish] = useState(false)

  function change(action: Action) {
    let message: string | undefined
    onUpdate((current) => {
      const result = applyAction(current, action)
      message = result.message
      return result.match
    })
    if (message) setNotice({ id: Date.now(), text: message })
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
        return
      }
      if (event.key === 'u' || event.key === 'U') {
        event.preventDefault()
        change({ type: 'undo' })
      }
      if (event.key === ' ' && event.target === document.body) {
        event.preventDefault()
        change({ type: 'clock-toggle' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 2800)
    return () => window.clearTimeout(timer)
  }, [notice])

  const center = centerInfo(match)
  const result = resultText(match)
  const periodButton = nextPeriodLabel(match)
  const scorers = topScorers(match)
  const duo = match.teams.length === 2
  const virginCricket =
    match.sport === 'cricket' &&
    match.status === 'live' &&
    match.cricket.innings === 0 &&
    match.teams.every((team) => team.score === 0 && team.wickets === 0)

  return (
    <div className="live">
      <header className="live-bar">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          Matches
        </button>
        <div className="title-block">
          <p className="eyebrow">
            {sportName(match.sport)} · {periodLabel(match)}
          </p>
          <MatchTitle name={match.name} onCommit={(name) => change({ type: 'rename-match', name })} />
        </div>
        <div className="live-actions">
          <button type="button" className="btn btn-ghost" onClick={onPresent}>
            Display
          </button>
          {match.status === 'final' ? (
            <button type="button" className="btn btn-gold" onClick={onRematch}>
              Rematch
            </button>
          ) : confirmFinish ? (
            <div className="confirm-row">
              <button type="button" className="btn btn-danger" onClick={() => change({ type: 'finish' })}>
                End match
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmFinish(false)}>
                Keep going
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmFinish(true)}>
              Finish
            </button>
          )}
        </div>
      </header>

      {result && <p className="banner">{result}</p>}

      <div className="clock-row">
        <div className={match.clockMs === 0 && match.clockMode === 'down' ? 'clock-pill is-zero' : 'clock-pill'}>
          <button
            type="button"
            className="btn btn-small"
            onClick={() => change({ type: 'clock-toggle' })}
            disabled={match.status === 'final'}
          >
            {match.clockRunning ? 'Pause' : 'Start'}
          </button>
          <strong>{formatClock(match.clockMs, match.clockMode)}</strong>
          {match.clockMode === 'up' && match.periodLengthMs > 0 && (
            <span className="muted">/ {formatClock(match.periodLengthMs, 'down')}</span>
          )}
          <button
            type="button"
            className="btn btn-small btn-ghost"
            onClick={() => change({ type: 'clock-reset' })}
            disabled={match.status === 'final'}
          >
            Reset
          </button>
        </div>
        <p className="muted hint">Press U to undo. Space starts the clock when no field is focused.</p>
      </div>

      <div className={duo ? 'board duo' : 'board multi'}>
        {match.teams.map((team) => (
          <TeamCard
            key={team.id}
            match={match}
            team={team}
            selectedId={selected[team.id] ?? ''}
            onSelect={(playerId) => setSelected((current) => ({ ...current, [team.id]: playerId }))}
            onAction={change}
          />
        ))}
        {duo && center && (
          <aside className="center-card">
            <p className="eyebrow">{center.kicker}</p>
            <p className="center-primary">{center.primary}</p>
            <p className="muted">{center.detail}</p>
            <div className="stack">
              <button type="button" className="btn" onClick={() => change({ type: 'undo' })} disabled={match.history.length === 0}>
                Undo
              </button>
              {periodButton && (
                <button type="button" className="btn btn-gold" onClick={() => change({ type: 'next-period' })}>
                  {periodButton}
                </button>
              )}
              {match.sport === 'cricket' && match.status === 'live' && match.cricket.innings === 0 && (
                <button type="button" className="btn" onClick={() => change({ type: 'end-innings' })}>
                  End innings
                </button>
              )}
              {virginCricket &&
                match.teams.map((team) => (
                  <button
                    key={team.id}
                    type="button"
                    className={match.cricket.batting === match.teams.indexOf(team) ? 'btn btn-gold' : 'btn btn-ghost'}
                    onClick={() => change({ type: 'set-batting', teamId: team.id })}
                  >
                    {team.name} bat
                  </button>
                ))}
            </div>
          </aside>
        )}
      </div>

      {!duo && (
        <div className="row wrap">
          <button type="button" className="btn" onClick={() => change({ type: 'undo' })} disabled={match.history.length === 0}>
            Undo
          </button>
          {periodButton && (
            <button type="button" className="btn btn-gold" onClick={() => change({ type: 'next-period' })}>
              {periodButton}
            </button>
          )}
        </div>
      )}

      <div className="lower">
        <section className="log" aria-label="Score log">
          <h2>Log</h2>
          <ol>
            {[...match.log].reverse().slice(0, 40).map((entry) => {
              const team = match.teams.find((item) => item.id === entry.teamId)
              return (
                <li key={entry.id} className="log-item">
                  <span className="log-dot" style={{ background: team?.color ?? '#8ea0b5' }} />
                  <span>{entry.text}</span>
                  <time>{formatTime(entry.at)}</time>
                </li>
              )
            })}
          </ol>
        </section>
        {scorers.length > 0 && (
          <section className="scorers" aria-label="Player totals">
            <h2>{pointsUnit(match.sport) === 'goals' ? 'Goals' : 'Scoring'}</h2>
            <ul>
              {scorers.map((row) => (
                <li key={row.id}>
                  <span className="log-dot" style={{ background: row.color }} />
                  <span>
                    {row.name}
                    <small>{row.team}</small>
                  </span>
                  <strong>
                    {row.points} {pointsUnit(match.sport)}
                  </strong>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {notice && (
        <p className="notice" role="status">
          {notice.text}
        </p>
      )}
    </div>
  )
}

function MatchTitle({ name, onCommit }: { name: string; onCommit: (name: string) => void }) {
  const [draft, setDraft] = useDraft(name)
  return (
    <input
      className="title-input"
      aria-label="Match name"
      value={draft}
      maxLength={60}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft.trim() && draft.trim() !== name) onCommit(draft)
        else setDraft(name)
      }}
    />
  )
}

function TeamCard({
  match,
  team,
  selectedId,
  onSelect,
  onAction,
}: {
  match: Match
  team: Team
  selectedId: string
  onSelect: (playerId: string) => void
  onAction: (action: Action) => void
}) {
  const index = match.teams.findIndex((item) => item.id === team.id)
  const fielding = match.sport === 'cricket' && match.cricket.batting !== index && match.status === 'live' && !match.cricket.complete
  const winner = match.winnerId === team.id
  return (
    <section
      className={winner ? 'team-card is-winner' : fielding ? 'team-card is-quiet' : 'team-card'}
      style={{ '--team': team.color } as CSSProperties}
    >
      <div className="row spread">
        <TeamName
          name={team.name}
          onCommit={(name) => onAction({ type: 'rename-team', teamId: team.id, name })}
        />
        {winner && <span className="badge badge-final">Winner</span>}
        {match.sport === 'cricket' && match.cricket.batting === index && match.status === 'live' && !match.cricket.complete && (
          <span className="badge badge-live">Batting</span>
        )}
      </div>
      <p key={teamScoreText(match, index)} className="score-value">
        {teamScoreText(match, index)}
      </p>
      <p className="team-meta">{teamMeta(match, index)}</p>
      {(match.sport === 'basketball' || match.sport === 'soccer' || match.sport === 'custom') && team.byPeriod.length > 1 && (
        <p className="period-line">
          {team.byPeriod.map((value, periodIndex) => (
            <span key={periodIndex} className={periodIndex === match.period - 1 ? 'is-current' : ''}>
              {value}
            </span>
          ))}
        </p>
      )}
      <ScorePad match={match} team={team} playerId={selectedId || undefined} disabled={fielding} onAction={onAction} />
      <div className="roster">
        <div className="row spread">
          <h3>Players</h3>
          <ColorDots color={team.color} onPick={(color) => onAction({ type: 'set-color', teamId: team.id, color })} />
        </div>
        {team.players.length === 0 ? (
          <p className="muted">Add players to credit them with the next score.</p>
        ) : (
          <div className="chips">
            {team.players.map((player) => (
              <button
                key={player.id}
                type="button"
                className={player.id === selectedId ? 'chip is-selected' : 'chip'}
                onClick={() => onSelect(player.id === selectedId ? '' : player.id)}
              >
                {player.number ? `#${player.number} ` : ''}
                {player.name}
                {player.points > 0 ? ` · ${player.points}` : ''}
              </button>
            ))}
          </div>
        )}
        {selectedId && <p className="muted">Next score goes to the highlighted player.</p>}
        <AddPlayer teamId={team.id} onAction={onAction} />
        {team.players.length > 0 && (
          <details className="edit-roster">
            <summary>Edit roster</summary>
            {team.players.map((player) => (
              <PlayerEditor key={player.id} teamId={team.id} player={player} onAction={onAction} />
            ))}
          </details>
        )}
      </div>
    </section>
  )
}

function TeamName({ name, onCommit }: { name: string; onCommit: (name: string) => void }) {
  const [draft, setDraft] = useDraft(name)
  return (
    <input
      className="team-name"
      aria-label="Team name"
      value={draft}
      maxLength={40}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft.trim() && draft.trim() !== name) onCommit(draft)
        else setDraft(name)
      }}
    />
  )
}

function ColorDots({ color, onPick }: { color: string; onPick: (color: string) => void }) {
  return (
    <div className="swatches compact" role="group" aria-label="Team color">
      {TEAM_COLORS.map((item) => (
        <button
          key={item}
          type="button"
          className={item === color ? 'swatch is-on' : 'swatch'}
          style={{ background: item }}
          aria-label={`Use ${item}`}
          onClick={() => onPick(item)}
        />
      ))}
    </div>
  )
}

function AddPlayer({ teamId, onAction }: { teamId: string; onAction: (action: Action) => void }) {
  const [name, setName] = useState('')
  const [number, setNumber] = useState('')
  function add() {
    if (!name.trim()) return
    onAction({ type: 'add-player', teamId, name, number })
    setName('')
    setNumber('')
  }
  return (
    <div className="inline-add">
      <input className="num-input" value={number} maxLength={3} placeholder="#" aria-label="Jersey number" onChange={(event) => setNumber(event.target.value)} />
      <input
        value={name}
        maxLength={40}
        placeholder="Add player"
        aria-label="Player name"
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            add()
          }
        }}
      />
      <button type="button" className="btn btn-small" onClick={add}>
        Add
      </button>
    </div>
  )
}

function PlayerEditor({
  teamId,
  player,
  onAction,
}: {
  teamId: string
  player: Player
  onAction: (action: Action) => void
}) {
  const [name, setName] = useDraft(player.name)
  const [number, setNumber] = useDraft(player.number)

  function commit() {
    const nextName = name.trim()
    if (!nextName) {
      setName(player.name)
      setNumber(player.number)
      return
    }
    if (nextName === player.name && number.trim() === player.number) return
    onAction({ type: 'rename-player', teamId, playerId: player.id, name: nextName, number })
  }

  return (
    <div className="player-draft">
      <input
        className="num-input"
        value={number}
        maxLength={3}
        aria-label={`Number for ${player.name}`}
        onChange={(event) => setNumber(event.target.value)}
        onBlur={commit}
      />
      <input
        value={name}
        maxLength={40}
        aria-label={`Name for ${player.name}`}
        onChange={(event) => setName(event.target.value)}
        onBlur={commit}
      />
      <button
        type="button"
        className="icon-btn"
        aria-label={`Remove ${player.name}`}
        onClick={() => onAction({ type: 'remove-player', teamId, playerId: player.id })}
      >
        ×
      </button>
    </div>
  )
}

function ScorePad({
  match,
  team,
  playerId,
  disabled,
  onAction,
}: {
  match: Match
  team: Team
  playerId?: string
  disabled: boolean
  onAction: (action: Action) => void
}) {
  const locked = disabled || match.status === 'final'
  if (match.sport === 'cricket' && disabled && match.status === 'live') {
    return <p className="fielding-note">Fielding</p>
  }
  if (match.sport === 'basketball') {
    return (
      <div className="score-actions">
        {[1, 2, 3].map((points) => (
          <button key={points} type="button" className="point-btn" disabled={locked} onClick={() => onAction({ type: 'score', teamId: team.id, points, playerId })}>
            +{points}
          </button>
        ))}
        <button type="button" className="minor-btn" disabled={locked} onClick={() => onAction({ type: 'foul', teamId: team.id })}>
          Foul
        </button>
        <button type="button" className="minor-btn" disabled={locked} onClick={() => onAction({ type: 'score', teamId: team.id, points: -1 })}>
          −1
        </button>
      </div>
    )
  }
  if (match.sport === 'soccer') {
    return (
      <div className="score-actions">
        <button type="button" className="point-btn wide" disabled={locked} onClick={() => onAction({ type: 'score', teamId: team.id, points: 1, playerId })}>
          Goal
        </button>
        <button type="button" className="minor-btn" disabled={locked} onClick={() => onAction({ type: 'score', teamId: team.id, points: -1 })}>
          −1
        </button>
        <button type="button" className="warn-btn" disabled={locked} onClick={() => onAction({ type: 'card', teamId: team.id, card: 'yellow' })}>
          Yellow
        </button>
        <button type="button" className="warn-btn" disabled={locked} onClick={() => onAction({ type: 'card', teamId: team.id, card: 'red' })}>
          Red
        </button>
      </div>
    )
  }
  if (match.sport === 'volleyball' || match.sport === 'badminton' || match.sport === 'tennis') {
    return (
      <div className="score-actions">
        <button type="button" className="point-btn wide" disabled={locked} onClick={() => onAction({ type: 'score', teamId: team.id, points: 1, playerId })}>
          Point
        </button>
      </div>
    )
  }
  if (match.sport === 'cricket') {
    return (
      <div className="score-actions">
        {[1, 2, 3, 4, 6].map((points) => (
          <button key={points} type="button" className="point-btn" disabled={locked} onClick={() => onAction({ type: 'score', teamId: team.id, points, playerId })}>
            +{points}
          </button>
        ))}
        <button type="button" className="warn-btn" disabled={locked} onClick={() => onAction({ type: 'wicket', teamId: team.id })}>
          Wicket
        </button>
      </div>
    )
  }
  return (
    <div className="score-actions">
      {match.customSteps.map((points) => (
        <button key={points} type="button" className="point-btn" disabled={locked} onClick={() => onAction({ type: 'score', teamId: team.id, points, playerId })}>
          +{points}
        </button>
      ))}
      <button type="button" className="minor-btn" disabled={locked} onClick={() => onAction({ type: 'score', teamId: team.id, points: -1 })}>
        −1
      </button>
    </div>
  )
}
