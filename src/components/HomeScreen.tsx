import type { Match } from '../types.ts'
import { matchSummary, resultText, sportName, timeAgo } from '../format.ts'

interface HomeScreenProps {
  matches: Match[]
  onCreate: () => void
  onDemo: () => void
  onOpen: (id: string) => void
  onRematch: (match: Match) => void
  onDelete: (id: string) => void
}

export function HomeScreen({ matches, onCreate, onDemo, onOpen, onRematch, onDelete }: HomeScreenProps) {
  return (
    <div className="home">
      <header className="home-hero">
        <p className="eyebrow">Sideline board</p>
        <h1>Scoreboard</h1>
        <p className="lede">
          Choose a game, add the teams and players, then keep the score as the match happens.
        </p>
        <div className="home-actions">
          <button type="button" className="btn btn-gold" onClick={onCreate}>
            New match
          </button>
          <button type="button" className="btn btn-ghost" onClick={onDemo}>
            Try a demo
          </button>
        </div>
      </header>

      <ol className="steps">
        <li>
          <span>1</span>
          <div>
            <strong>Choose the game</strong>
            <p>Basketball, soccer, volleyball, tennis, badminton, cricket, or a custom board.</p>
          </div>
        </li>
        <li>
          <span>2</span>
          <div>
            <strong>Add teams and players</strong>
            <p>Name each side, pick a color, and build the roster. You can add people during the match too.</p>
          </div>
        </li>
        <li>
          <span>3</span>
          <div>
            <strong>Run the score</strong>
            <p>Tap points, credit a player, undo a mistake, and open a full-screen display.</p>
          </div>
        </li>
      </ol>

      {matches.length > 0 && (
        <section className="match-list" aria-label="Saved matches">
          <div className="section-head">
            <h2>Matches</h2>
            <p className="muted">Saved in this browser.</p>
          </div>
          {matches.map((match) => (
            <MatchCard
              key={match.id}
              match={match}
              onOpen={onOpen}
              onRematch={onRematch}
              onDelete={onDelete}
            />
          ))}
        </section>
      )}
    </div>
  )
}

function MatchCard({
  match,
  onOpen,
  onRematch,
  onDelete,
}: {
  match: Match
  onOpen: (id: string) => void
  onRematch: (match: Match) => void
  onDelete: (id: string) => void
}) {
  const result = resultText(match)
  return (
    <article className="match-card">
      <button type="button" className="match-open" onClick={() => onOpen(match.id)}>
        <span className="match-copy">
          <span className="row wrap">
            <strong>{match.name}</strong>
            <span className={match.status === 'live' ? 'badge badge-live' : 'badge badge-final'}>
              {match.status === 'live' ? 'Live' : 'Final'}
            </span>
          </span>
          <span className="muted">
            {sportName(match.sport)} · {timeAgo(match.updatedAt)}
            {result ? ` · ${result}` : ''}
          </span>
        </span>
        <span className="scoreline">{matchSummary(match)}</span>
        <span className="team-names">{match.teams.map((team) => team.name).join('   ·   ')}</span>
      </button>
      <div className="row">
        <button type="button" className="btn btn-small btn-ghost" onClick={() => onRematch(match)}>
          Rematch
        </button>
        <DeleteMatch onDelete={() => onDelete(match.id)} />
      </div>
    </article>
  )
}

function DeleteMatch({ onDelete }: { onDelete: () => void }) {
  return (
    <details className="confirm">
      <summary>Delete</summary>
      <button type="button" className="btn btn-small btn-danger" onClick={onDelete}>
        Delete match
      </button>
    </details>
  )
}
