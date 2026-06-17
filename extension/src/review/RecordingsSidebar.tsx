import { useEffect, useRef, useState } from 'react'
import { listRecordings } from './storage'
import type { RecordingMeta } from './storage'
import { buildBackup, importBackup } from './backup'
import { importAudioRecording } from './audioImport'
import { useActiveJobs } from './useActiveJobs'
import { getJob } from './transcribeJobs'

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
  const audioInputRef = useRef<HTMLInputElement | null>(null)
  const activeJobs = useActiveJobs()

  function isTranscribing(recordingId: string): boolean {
    const jobId = getJob(recordingId)
    return !!jobId && activeJobs.has(jobId)
  }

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

  async function handleImportAudio(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const id = await importAudioRecording(file)
      await load()
      onSelect(id) // abre a reunião importada (pronta para transcrever)
    } catch (err) {
      alert(`Falha ao importar áudio: ${(err as Error).message}`)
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
      <h1 className="sidebar-title">
        Minhas Reuniões
        <a className="sidebar-gear" href="../settings/index.html" title="Configurações" aria-label="Configurações">⚙️</a>
      </h1>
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
      <div className="sidebar-actions">
        <button onClick={() => audioInputRef.current?.click()}>➕ Importar áudio</button>
        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*,video/mp4,.m4a,.mp3,.wav,.ogg,.webm,.aac,.flac"
          aria-label="Importar arquivo de áudio"
          style={{ display: 'none' }}
          onChange={handleImportAudio}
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
                {isTranscribing(rec.id) && <span className="rec-processing"> · ⏳ transcrevendo…</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
