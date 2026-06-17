import { useEffect, useRef, useState } from 'react'
import { listRecordings } from './storage'
import type { RecordingMeta } from './storage'
import { buildBackup, importBackup } from './backup'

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
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  function load() {
    return listRecordings()
      .then((recs) => setRecordings([...recs].sort((a, b) => b.startedAt - a.startedAt)))
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  async function handleExport() {
    try {
      const backup = await buildBackup(Date.now())
      const stamp = new Date().toISOString().slice(0, 10)
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }))
      a.download = `mtt-backup-${stamp}.json`
      a.click()
      URL.revokeObjectURL(a.href)
    } catch (e) {
      alert(`Falha ao exportar: ${(e as Error).message}`)
    }
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // permite reimportar o mesmo arquivo
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      const n = await importBackup(data)
      await load()
      alert(`${n} reunião(ões) importada(s).`)
    } catch (err) {
      alert(`Falha ao importar: ${(err as Error).message}`)
    }
  }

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
      <div className="sidebar-actions">
        <button onClick={handleExport}>⬇ Backup</button>
        <button onClick={() => fileInputRef.current?.click()}>⬆ Importar</button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          aria-label="Importar backup"
          style={{ display: 'none' }}
          onChange={handleImport}
        />
      </div>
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
