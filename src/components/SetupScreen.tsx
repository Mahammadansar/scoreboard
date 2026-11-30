import { useState, type CSSProperties } from 'react'
import {
  SPORTS,
  TEAM_COLORS,
  defaultPeriodMinutes,
  defaultTeamName,
  periodFieldLabel,
  sportInfo,
} from '../sports.ts'
import type { NewMatchInput, SportId } from '../types.ts'

interface DraftPlayer {
  key: string
  name: string
  number: string
}

interface DraftTeam {
  key: string
  name: string
  color: string
  players: DraftPlayer[]
}

interface SetupScreenProps {
  onCancel: () => void
  onStart: (input: NewMatchInput) => void
}

function isGeneric(name: string): boolean {
  return /^(Home|Away|Team \d+|Player \d+)$/.test(name.trim())
}

function blankTeam(sport: SportId, index: number): DraftTeam {
  return {
    key: crypto.randomUUID(),
    name: defaultTeamName(sport, index),
    color: TEAM_COLORS[index % TEAM_COLORS.length],
    players: [],
  }
}

export function SetupScreen({ onCancel, onStart }: SetupScreenProps) {
  const [sport, setSport] = useState<SportId>('basketball')
  const [name, setName] = useState('Friday night')
  const [minutes, setMinutes] = useState(defaultPeriodMinutes('basketball'))
  const [steps, setSteps] = useState<number[]>([1, 2, 3])
  const [stepDraft, setStepDraft] = useState('')
  const [batting, setBatting] = useState(0)
  const [teams, setTeams] = useState<DraftTeam[]>(() => [blankTeam('basketball', 0), blankTeam('basketball', 1)])
  const info = sportInfo(sport)
  const minuteLabel = periodFieldLabel(sport)

  function selectSport(next: SportId) {
    setSport(next)
    setMinutes(defaultPeriodMinutes(next))
    setBatting(0)
    setTeams((current) => {
      const max = next === 'custom' ? 6 : 2
      const trimmed = current.slice(0, max).map((team, index) => ({
        ...team,
        name: isGeneric(team.name) ? defaultTeamName(next, index) : team.name,
      }))
      while (trimmed.length < 2) trimmed.push(blankTeam(next, trimmed.length))
      return trimmed
    })
  }

  function updateTeam(key: string, recipe: (team: DraftTeam) => DraftTeam) {
    setTeams((current) => current.map((team) => (team.key === key ? recipe(team) : team)))
  }

  function addStep() {
    const value = Math.round(Number(stepDraft))
    if (!Number.isFinite(value) || value <= 0 || value > 99) return
    setSteps((current) => [...new Set([...current, value])].sort((a, b) => a - b))
    setStepDraft('')
  }

  function start() {
    onStart({
      name,
      sport,
      periodMinutes: minutes,
      customSteps: steps,
      battingFirst: Math.min(batting, teams.length - 1),
      teams: teams.map((team) => ({
        name: team.name,
        color: team.color,
        players: team.players
          .filter((player) => player.name.trim())
          .map((player) => ({ name: player.name, number: player.number })),
      })),
    })
  }

  return (
    <div className="setup">
      <div className="section-head">
        <div>
          <p className="eyebrow">New match</p>
          <h1>Set up the board</h1>
        </div>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>

      <div className="setup-layout">
        <div className="sport-grid" role="listbox" aria-label="Game type">
          {SPORTS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="option"
              aria-selected={item.id === sport}
              className={item.id === sport ? 'sport-card is-selected' : 'sport-card'}
              onClick={() => selectSport(item.id)}
            >
              <span className="sport-mark">{item.mark}</span>
              <span>
                <strong>{item.name}</strong>
                <small>{item.summary}</small>
              </span>
            </button>
          ))}
        </div>

        <div className="setup-form">
          <label className="field">
            <span>Match name</span>
            <input value={name} maxLength={60} onChange={(event) => setName(event.target.value)} />
          </label>
          <p className="rules">{info.rules}</p>

          {minuteLabel && (
            <label className="field">
              <span>{minuteLabel}</span>
              <input
                type="number"
                min={0}
                max={90}
                value={minutes}
                onChange={(event) => setMinutes(Math.max(0, Math.round(Number(event.target.value) || 0)))}
              />
            </label>
          )}

          {sport === 'custom' && (
            <div className="field">
              <span>Point buttons</span>
              <div className="step-chips">
                {steps.map((step) => (
                  <button
                    key={step}
                    type="button"
                    className="chip"
                    onClick={() => setSteps((current) => (current.length === 1 ? current : current.filter((item) => item !== step)))}
                  >
                    +{step} ×
                  </button>
                ))}
              </div>
              <div className="inline-add">
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={stepDraft}
                  placeholder="Add a value"
                  onChange={(event) => setStepDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      addStep()
                    }
                  }}
                />
                <button type="button" className="btn btn-small" onClick={addStep}>
                  Add
                </button>
              </div>
            </div>
          )}

          {sport === 'cricket' && (
            <label className="field">
              <span>Batting first</span>
              <select value={batting} onChange={(event) => setBatting(Number(event.target.value))}>
                {teams.map((team, index) => (
                  <option key={team.key} value={index}>
                    {team.name || `Team ${index + 1}`}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="team-grid">
            {teams.map((team, index) => (
              <TeamEditor
                key={team.key}
                team={team}
                index={index}
                canRemove={sport === 'custom' && teams.length > 2}
                onChange={(recipe) => updateTeam(team.key, recipe)}
                onRemove={() => setTeams((current) => current.filter((item) => item.key !== team.key))}
              />
            ))}
          </div>

          {sport === 'custom' && teams.length < 6 && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setTeams((current) => [...current, blankTeam('custom', current.length)])}
            >
              Add team
            </button>
          )}

          <button type="button" className="btn btn-gold btn-start" onClick={start}>
            Start match
          </button>
        </div>
      </div>
    </div>
  )
}

function TeamEditor({
  team,
  index,
  canRemove,
  onChange,
  onRemove,
}: {
  team: DraftTeam
  index: number
  canRemove: boolean
  onChange: (recipe: (team: DraftTeam) => DraftTeam) => void
  onRemove: () => void
}) {
  const [playerName, setPlayerName] = useState('')
  const [playerNumber, setPlayerNumber] = useState('')

  function addPlayer() {
    const name = playerName.trim()
    if (!name) return
    onChange((current) => ({
      ...current,
      players: [
        ...current.players,
        { key: crypto.randomUUID(), name, number: playerNumber.trim().slice(0, 3) },
      ],
    }))
    setPlayerName('')
    setPlayerNumber('')
  }

  return (
    <section className="editor-card" style={{ '--team': team.color } as CSSProperties}>
      <div className="row spread">
        <h2>Team {index + 1}</h2>
        {canRemove && (
          <button type="button" className="btn btn-small btn-ghost" onClick={onRemove}>
            Remove
          </button>
        )}
      </div>
      <label className="field">
        <span>Name</span>
        <input
          value={team.name}
          maxLength={40}
          onChange={(event) => onChange((current) => ({ ...current, name: event.target.value }))}
        />
      </label>
      <div className="swatches" role="group" aria-label={`${team.name} color`}>
        {TEAM_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            className={color === team.color ? 'swatch is-on' : 'swatch'}
            style={{ background: color }}
            aria-label={`Use ${color}`}
            onClick={() => onChange((current) => ({ ...current, color }))}
          />
        ))}
      </div>
      <div className="roster-draft">
        <span className="field-label">Players</span>
        {team.players.length === 0 && <p className="muted">Optional. Add the people on this side.</p>}
        {team.players.map((player) => (
          <div key={player.key} className="player-draft">
            <span className="num">{player.number ? `#${player.number}` : '—'}</span>
            <span>{player.name}</span>
            <button
              type="button"
              className="icon-btn"
              aria-label={`Remove ${player.name}`}
              onClick={() =>
                onChange((current) => ({
                  ...current,
                  players: current.players.filter((item) => item.key !== player.key),
                }))
              }
            >
              ×
            </button>
          </div>
        ))}
        <div className="inline-add">
          <input
            className="num-input"
            value={playerNumber}
            maxLength={3}
            placeholder="#"
            aria-label={`Jersey number for team ${index + 1}`}
            onChange={(event) => setPlayerNumber(event.target.value)}
          />
          <input
            value={playerName}
            maxLength={40}
            placeholder="Player name"
            aria-label={`Player name for team ${index + 1}`}
            onChange={(event) => setPlayerName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                addPlayer()
              }
            }}
          />
          <button type="button" className="btn btn-small" onClick={addPlayer}>
            Add
          </button>
        </div>
      </div>
    </section>
  )
}
