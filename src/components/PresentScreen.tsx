import type { CSSProperties } from 'react'
import { centerInfo, formatClock, periodLabel, resultText, sportName, teamMeta, teamScoreText } from '../format.ts'
import type { Match } from '../types.ts'

interface PresentScreenProps {
  match: Match
  onExit: () => void
}

export function PresentScreen({ match, onExit }: PresentScreenProps) {
  const center = centerInfo(match)
  const result = resultText(match)

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen()
      return
    }
    void document.documentElement.requestFullscreen()
  }

  return (
    <div className="present">
      <header className="present-bar">
        <div>
          <p className="eyebrow">{sportName(match.sport)}</p>
          <h1>{match.name}</h1>
        </div>
        <div className="present-clock-block">
          <p>{periodLabel(match)}</p>
          <p className={match.clockMs === 0 && match.clockMode === 'down' ? 'present-clock is-zero' : 'present-clock'}>
            {formatClock(match.clockMs, match.clockMode)}
          </p>
        </div>
        <div className="row">
          <button type="button" className="btn btn-ghost" onClick={toggleFullscreen}>
            Full screen
          </button>
          <button type="button" className="btn btn-gold" onClick={onExit}>
            Exit display
          </button>
        </div>
      </header>
      {result && <p className="banner">{result}</p>}
      {center && (
        <div className="present-center">
          <p className="eyebrow">{center.kicker}</p>
          <p>{center.primary}</p>
          <p className="muted">{center.detail}</p>
        </div>
      )}
      <div className={match.teams.length === 2 ? 'present-board duo' : 'present-board multi'}>
        {match.teams.map((team, index) => (
          <section
            key={team.id}
            className={match.winnerId === team.id ? 'present-team is-winner' : 'present-team'}
            style={{ '--team': team.color } as CSSProperties}
          >
            <h2>{team.name}</h2>
            <p className="present-score">{teamScoreText(match, index)}</p>
            <p>{teamMeta(match, index)}</p>
          </section>
        ))}
      </div>
    </div>
  )
}
