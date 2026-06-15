import { useEffect, useState } from 'react'
import { listRecordings } from './storage'
import type { RecordingMeta } from './storage'

interface Props {
  selectedId: string | null
  onSelect: (id: string) => void
}

function formatDuration(ms: number): string {
  const m = Math.floor(ms / 60000)
  const s = Math.floor((ms % 60000) / 1000)
  return `${m}:${s.toString().padStart(2, '0')}`
}

function formatDate(epochMs: number): string {
  return new Date(epochMs).toLocaleDateString('pt-BR')
}

export default function RecordingsSidebar({ selectedId, onSelect }: Props) {
  const [recordings, setRecordings] = useState<RecordingMeta[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    listRecordings()
      .then((recs) => setRecordings([...recs].sort((a, b) => b.startedAt - a.startedAt)))
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return (
    <nav className="sidebar" aria-label="Gravações" aria-busy="true">
      <p>Carregando…</p>
    </nav>
  )

  if (error) return (
    <nav className="sidebar" aria-label="Gravações">
      <p role="alert">Erro: {error}</p>
    </nav>
  )

  return (
    <nav className="sidebar" aria-label="Gravações">
      <h1 className="sidebar-title">Minhas Reuniões</h1>
      <ul>
        {recordings.length === 0 && (
          <li><p>Nenhuma gravação.</p></li>
        )}
        {recordings.map((rec) => (
          <li key={rec.id} className={selectedId === rec.id ? 'selected' : ''}>
            <button onClick={() => onSelect(rec.id)}>
              <span className="rec-title">{rec.title}</span>
              <span className="rec-meta">
                {formatDate(rec.startedAt)} · {formatDuration(rec.durationMs)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
