import { useRef } from 'react'
import { useRecording } from './useRecording'
import { useAudioSync } from './useAudioSync'
import { useSpeakerNames } from './useSpeakerNames'
import { useTranscribe } from './useTranscribe'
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
  const segments = result?.segments ?? []
  const speakers = result?.speakers ?? []
  const { activeSeg, seekTo, onTimeUpdate } = useAudioSync(audioRef.current, segments)

  if (recLoading) return <main className="review-app"><p>Carregando…</p></main>
  if (recError) return <main className="review-app"><p>Erro: {recError}</p></main>
  if (!recording) return <main className="review-app"><p>Gravação não encontrada.</p></main>

  const uniqueSpeakers = [...new Set(speakers)]

  return (
    <main className="review-app">
      <h1>{recording.title}</h1>

      {audioUrl && (
        <audio
          ref={audioRef}
          controls
          src={audioUrl}
          data-testid="audio-player"
          onTimeUpdate={onTimeUpdate}
        />
      )}

      {status === 'idle' && (
        <button onClick={() => transcribe(recording.blob)}>Transcrever</button>
      )}

      {status === 'running' && (
        <div className="progress">
          <span>{stage ?? 'processando'}</span>
          <progress value={progress} max={1} />
        </div>
      )}

      {txError && <p className="error">{txError}</p>}

      {status === 'done' && result && (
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

          <TranscriptView
            segments={segments}
            speakerNames={names}
            activeSeg={activeSeg}
            onSegClick={seekTo}
          />

          <div className="export-buttons">
            <button onClick={() => downloadFile(exportTxt(segments, names), 'transcricao.txt', 'text/plain')}>
              Exportar TXT
            </button>
            <button onClick={() => downloadFile(exportSrt(segments, names), 'transcricao.srt', 'text/plain')}>
              Exportar SRT
            </button>
            <button onClick={() => downloadFile(exportJson(segments, names), 'transcricao.json', 'application/json')}>
              Exportar JSON
            </button>
          </div>
        </>
      )}
    </main>
  )
}
