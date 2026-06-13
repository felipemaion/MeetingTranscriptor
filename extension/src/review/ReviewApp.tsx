import { useEffect, useRef } from 'react'
import { useRecording } from './useRecording'
import { useAudioSync } from './useAudioSync'
import { useSpeakerNames } from './useSpeakerNames'
import { useTranscribe } from './useTranscribe'
import { useTranscriptState } from './useTranscriptState'
import PreviewBanner from './PreviewBanner'
import SpeakerCount from './SpeakerCount'
import SpeakerRenamer from './SpeakerRenamer'
import TranscriptView from './TranscriptView'
import { exportTxt, exportSrt, exportJson } from './export'

function getRecordingId(): string | null {
  return new URLSearchParams(window.location.search).get('rec')
}

function downloadFile(content: string, filename: string, type: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type }))
  a.download = filename
  a.click()
}

export default function ReviewApp() {
  const recId = getRecordingId()
  const { recording, audioUrl, loading: recLoading, error: recError } = useRecording(recId)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const { names, rename } = useSpeakerNames(recId)
  const { status, progress, stage, result, error: txError, transcribe } = useTranscribe()
  const { mode, displaySegments, speakers, addChunk, setFinal } = useTranscriptState()

  // Quando o passe final chega, promove o preview para o transcript diarizado
  useEffect(() => {
    if (result && mode !== 'final') setFinal(result)
  }, [result, mode, setFinal])

  const { activeSeg, seekTo, onTimeUpdate } = useAudioSync(audioRef.current, displaySegments)

  if (recLoading) return (
    <main className="review-app" aria-busy="true">
      <p role="status">Carregando…</p>
    </main>
  )
  if (recError) return (
    <main className="review-app">
      <p role="alert">Erro: {recError}</p>
    </main>
  )
  if (!recording) return (
    <main className="review-app">
      <p role="alert">Gravação não encontrada.</p>
    </main>
  )

  const uniqueSpeakers = [...new Set(speakers)]
  const hasContent = mode !== 'idle'

  return (
    <main className="review-app">
      <h1>{recording.title}</h1>

      {audioUrl && (
        <audio
          ref={audioRef}
          controls
          src={audioUrl}
          data-testid="audio-player"
          aria-label={`Áudio: ${recording.title}`}
          onTimeUpdate={onTimeUpdate}
        />
      )}

      {status === 'idle' && mode === 'idle' && (
        <button onClick={() => transcribe(recording.blob)}>Transcrever</button>
      )}

      {status === 'running' && (
        <div className="progress" aria-live="polite">
          <span>{stage ?? 'processando'}</span>
          <progress value={progress} max={1} aria-label="Progresso da transcrição" />
        </div>
      )}

      {txError && <p role="alert" className="error">{txError}</p>}

      <PreviewBanner mode={mode} />

      {hasContent && (
        <>
          {mode === 'final' && uniqueSpeakers.length > 0 && (
            <>
              <SpeakerCount speakers={uniqueSpeakers} />
              <section className="speaker-map">
                {uniqueSpeakers.map((sid) => (
                  <SpeakerRenamer
                    key={sid}
                    speakerId={sid}
                    currentName={names[sid] ?? `Falante ${parseInt(sid.replace('SPEAKER_', ''), 10) + 1}`}
                    onRename={rename}
                  />
                ))}
              </section>
            </>
          )}

          <TranscriptView
            segments={displaySegments}
            speakerNames={names}
            activeSeg={activeSeg}
            onSegClick={seekTo}
          />

          {mode === 'final' && (
            <div className="export-buttons">
              <button onClick={() => downloadFile(exportTxt(displaySegments, names), 'transcricao.txt', 'text/plain')}>
                Exportar TXT
              </button>
              <button onClick={() => downloadFile(exportSrt(displaySegments, names), 'transcricao.srt', 'text/plain')}>
                Exportar SRT
              </button>
              <button onClick={() => downloadFile(exportJson(displaySegments, names), 'transcricao.json', 'application/json')}>
                Exportar JSON
              </button>
            </div>
          )}
        </>
      )}

      {/* Expor addChunk para uso pela extensão via window (integração E6/E7) */}
      {void ((window as Window & { __mttAddChunk?: typeof addChunk }).__mttAddChunk = addChunk)}
    </main>
  )
}
