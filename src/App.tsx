import { useEffect, useState } from 'react'
import { HomeScreen } from './components/HomeScreen.tsx'
import { LiveScreen } from './components/LiveScreen.tsx'
import { PresentScreen } from './components/PresentScreen.tsx'
import { SetupScreen } from './components/SetupScreen.tsx'
import { createMatch, demoMatch, rematch, tickClock } from './scoring.ts'
import { loadMatches, loadOpenMatchId, saveMatches, saveOpenMatchId } from './storage.ts'
import type { Match, NewMatchInput } from './types.ts'

type View =
  | { kind: 'home' }
  | { kind: 'setup' }
  | { kind: 'live'; id: string }
  | { kind: 'present'; id: string }

export default function App() {
  const [matches, setMatches] = useState<Match[]>(() => loadMatches())
  const [view, setView] = useState<View>(() => {
    const id = loadOpenMatchId()
    return id ? { kind: 'live', id } : { kind: 'home' }
  })

  const clockRunning = matches.some((match) => match.clockRunning && match.status === 'live')

  useEffect(() => {
    const timer = window.setTimeout(() => saveMatches(matches), 200)
    return () => window.clearTimeout(timer)
  }, [matches])

  useEffect(() => {
    const open = view.kind === 'live' || view.kind === 'present' ? view.id : null
    const exists = open !== null && matches.some((match) => match.id === open)
    saveOpenMatchId(exists ? open : null)
  }, [view, matches])

  useEffect(() => {
    if (!clockRunning) return
    let last = Date.now()
    const timer = window.setInterval(() => {
      const now = Date.now()
      const delta = now - last
      last = now
      setMatches((current) => current.map((match) => tickClock(match, delta)))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [clockRunning])

  useEffect(() => {
    const active = view.kind === 'live' || view.kind === 'present' ? matches.find((match) => match.id === view.id) : undefined
    document.title = active ? `${active.name} · Scoreboard` : 'Scoreboard'
  }, [view, matches])

  function updateMatch(id: string, recipe: (match: Match) => Match) {
    setMatches((current) => current.map((match) => (match.id === id ? recipe(match) : match)))
  }

  function openMatch(id: string) {
    setView({ kind: 'live', id })
  }

  function startMatch(input: NewMatchInput) {
    const created = createMatch(input)
    setMatches((current) => [created, ...current])
    setView({ kind: 'live', id: created.id })
  }

  function startDemo() {
    const created = demoMatch()
    setMatches((current) => [created, ...current])
    setView({ kind: 'live', id: created.id })
  }

  function startRematch(source: Match) {
    const created = rematch(source)
    setMatches((current) => [created, ...current])
    setView({ kind: 'live', id: created.id })
  }

  const active =
    view.kind === 'live' || view.kind === 'present' ? matches.find((match) => match.id === view.id) : undefined
  const ordered = [...matches].sort((a, b) => b.updatedAt - a.updatedAt)
  const showHome = view.kind === 'home' || ((view.kind === 'live' || view.kind === 'present') && !active)

  return (
    <div className={view.kind === 'present' ? 'app presenting' : 'app'}>
      {showHome && (
        <HomeScreen
          matches={ordered}
          onCreate={() => setView({ kind: 'setup' })}
          onDemo={startDemo}
          onOpen={openMatch}
          onRematch={startRematch}
          onDelete={(id) => {
            setMatches((current) => current.filter((match) => match.id !== id))
            setView({ kind: 'home' })
          }}
        />
      )}
      {view.kind === 'setup' && <SetupScreen onCancel={() => setView({ kind: 'home' })} onStart={startMatch} />}
      {view.kind === 'live' && active && (
        <LiveScreen
          match={active}
          onUpdate={(recipe) => updateMatch(active.id, recipe)}
          onBack={() => setView({ kind: 'home' })}
          onPresent={() => setView({ kind: 'present', id: active.id })}
          onRematch={() => startRematch(active)}
        />
      )}
      {view.kind === 'present' && active && (
        <PresentScreen match={active} onExit={() => setView({ kind: 'live', id: active.id })} />
      )}
    </div>
  )
}
