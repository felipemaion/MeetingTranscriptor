import { useRecording } from './useRecording'

function getRecordingId(): string | null {
  return new URLSearchParams(window.location.search).get('rec')
}

export default function ReviewApp() {
  const id = getRecordingId()
  const { recording, audioUrl, loading, error } = useRecording(id)

  if (loading) return <main className="review-app"><p>Carregando…</p></main>
  if (error) return <main className="review-app"><p>Erro: {error}</p></main>
  if (!recording) return <main className="review-app"><p>Gravação não encontrada.</p></main>

  return (
    <main className="review-app">
      <h1>{recording.title}</h1>
      {audioUrl && (
        <audio controls src={audioUrl} data-testid="audio-player" />
      )}
    </main>
  )
}
