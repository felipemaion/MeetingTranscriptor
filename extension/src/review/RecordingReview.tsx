import { useEffect, useRef, useState } from 'react'
import { useRecording } from './useRecording'
import EditableTitle from './EditableTitle'
import { useAudioSync } from './useAudioSync'
import { useSpeakerNames } from './useSpeakerNames'
import { useTranscribe } from './useTranscribe'
import { useTranscriptState } from './useTranscriptState'
import { useSummary } from './useSummary'
import PreviewBanner from './PreviewBanner'
import SpeakerCount from './SpeakerCount'
import SpeakerRenamer from './SpeakerRenamer'
import TranscriptView from './TranscriptView'
import MinutesView from './MinutesView'
import CollapsibleSection from './CollapsibleSection'
import { exportTxt, exportSrt, exportJson } from './export'
import { patchRecording, deleteRecording } from './storage'
import { clearSpeakerNames } from './useSpeakerNames'
import { getJob, setJob, clearJob } from './transcribeJobs'
import { getSettings } from '../shared/settings'

interface Props {
  recId: string
  /** Avisa o pai (ReviewApp) que metadados mudaram, p/ atualizar a sidebar. */
  onChanged?: () => void
  /** Avisa o pai que a reunião foi apagada (deselecionar + atualizar a lista). */
  onDeleted?: () => void
}

function downloadFile(content: string, filename: string, type: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type }))
  a.download = filename
  a.click()
}

function slugify(s: string): string {
  return s.replace(/[^\p{L}\p{N}_-]+/gu, '_').replace(/^_+|_+$/g, '') || 'reuniao'
}

/** Converte o campo "nº de falantes" em min/max (exato) para a diarização. */
export function speakerHintOptions(hint: string): { minSpeakers?: number; maxSpeakers?: number } {
  const n = parseInt(hint, 10)
  if (!Number.isInteger(n) || n < 1) return {}
  return { minSpeakers: n, maxSpeakers: n }
}

/**
 * Lista de falantes para nomear: os detectados, completados até o nº que o
 * usuário pediu. Se pedi 5 e a diarização achou só 2, ainda quero 5 campos
 * (posso reatribuir falas manualmente aos slots vazios). Nunca corta os
 * detectados. Ordena por número e remove duplicatas.
 */
export function falantesParaNomear(detectados: string[], nPedido: number): string[] {
  const ids = new Set(detectados)
  const alvo = Number.isInteger(nPedido) && nPedido > 0 ? nPedido : 0
  for (let i = 0; i < alvo; i++) ids.add(`SPEAKER_${String(i).padStart(2, '0')}`)
  return [...ids].sort(
    (a, b) => parseInt(a.replace('SPEAKER_', ''), 10) - parseInt(b.replace('SPEAKER_', ''), 10),
  )
}

export default function RecordingReview({ recId, onChanged, onDeleted }: Props) {
  const { recording, audioUrl, loading: recLoading, error: recError } = useRecording(recId)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const { names, rename } = useSpeakerNames(recId)
  const { status, progress, stage, jobId, result, error: txError, transcribe, resume } = useTranscribe()
  const { mode, displaySegments, speakers, finalResult, addChunk, setFinal, reassign } = useTranscriptState()
  const { status: summaryStatus, markdown, error: summaryError, generate: generateSummary, restore: restoreSummary } = useSummary()
  const [title, setTitle] = useState('')
  const [speakerHint, setSpeakerHint] = useState(() => getSettings().defaultSpeakers)

  useEffect(() => { if (recording) setTitle(recording.title) }, [recording])

  function handleRename(novo: string) {
    setTitle(novo)
    patchRecording(recId, { title: novo }).catch(() => {})
    onChanged?.()
  }

  function handleTranscribe() {
    if (!recording) return
    if (mode === 'final' &&
        !window.confirm('Refazer a transcrição? As correções manuais de falante serão substituídas.')) {
      return
    }
    const lang = getSettings().language
    transcribe(recording.blob, {
      ...speakerHintOptions(speakerHint),
      ...(lang && lang !== 'auto' ? { language: lang } : {}),
    })
  }

  function downloadAudio() {
    if (!recording) return
    const url = URL.createObjectURL(recording.blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${slugify(title || recording.title)}.webm`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function handleDelete() {
    if (!window.confirm('Apagar esta reunião? A transcrição e a ata serão removidas.')) return
    const apagarAudio = window.confirm(
      'Apagar também o arquivo de áudio gravado? Isso libera espaço e não pode ser desfeito.\n\n' +
      'OK = apaga tudo · Cancelar = mantém o áudio (você pode retranscrever depois).',
    )
    clearSpeakerNames(recId)
    if (apagarAudio) {
      await deleteRecording(recId)
    } else {
      await patchRecording(recId, { transcript: undefined, summary: undefined })
    }
    onDeleted?.()
  }

  // Mostra a transcrição/ata já salvas ao reabrir a reunião (sem re-transcrever).
  useEffect(() => {
    if (recording?.transcript && mode === 'idle') setFinal(recording.transcript)
  }, [recording, mode, setFinal])
  useEffect(() => {
    if (recording?.summary) restoreSummary(recording.summary)
  }, [recording, restoreSummary])

  // Aplica o resultado da transcrição (inclusive ao "Transcrever novamente",
  // quando já estamos em 'final' — o novo passe substitui o anterior).
  useEffect(() => {
    if (result) setFinal(result)
  }, [result, setFinal])

  // Reconecta a uma transcrição em andamento ao reabrir a reunião (o job segue
  // no backend mesmo trocando de reunião). Se o job sumiu, limpa a referência.
  useEffect(() => {
    if (!recording || recording.transcript || status !== 'idle') return
    const saved = getJob(recId)
    if (saved) resume(saved).then((ok) => { if (!ok) clearJob(recId) })
  }, [recording, recId, status, resume])

  // Persiste/limpa a referência do job para sobreviver à troca de reunião.
  useEffect(() => { if (jobId) setJob(recId, jobId) }, [jobId, recId])
  useEffect(() => {
    if (status === 'done' || status === 'error') clearJob(recId)
  }, [status, recId])

  // Persiste a transcrição final sempre que muda (passe novo OU correção manual
  // de falante). Na restauração regrava o mesmo conteúdo — idempotente.
  useEffect(() => {
    if (finalResult) patchRecording(recId, { transcript: finalResult }).catch(() => {})
  }, [finalResult, recId])

  // Persiste a ata quando o backend devolve (ou ao restaurar — idempotente).
  useEffect(() => {
    if (summaryStatus === 'done' && markdown) patchRecording(recId, { summary: markdown }).catch(() => {})
  }, [summaryStatus, markdown, recId])

  const { activeSeg, seekTo, onTimeUpdate } = useAudioSync(audioRef.current, displaySegments)

  if (recLoading) return (
    <div className="recording-view" aria-busy="true">
      <p role="status">Carregando…</p>
    </div>
  )
  if (recError) return (
    <div className="recording-view">
      <p role="alert">Erro: {recError}</p>
    </div>
  )
  if (!recording) return (
    <div className="recording-view">
      <p role="alert">Gravação não encontrada.</p>
    </div>
  )

  const uniqueSpeakers = [...new Set(speakers)]
  // Slots para nomear: detectados + completados até o nº que o usuário pediu.
  const speakersParaNomear = falantesParaNomear(uniqueSpeakers, parseInt(speakerHint, 10))
  const hasContent = mode !== 'idle'

  return (
    <div className="recording-view">
      <EditableTitle value={title} onSave={handleRename} />

      {audioUrl && (
        <audio
          ref={audioRef}
          controls
          src={audioUrl}
          data-testid="audio-player"
          aria-label={`Áudio: ${title}`}
          onTimeUpdate={onTimeUpdate}
        />
      )}

      <div className="audio-actions">
        <button onClick={downloadAudio}>⬇ Baixar áudio</button>
        <button className="btn-danger" onClick={handleDelete}>🗑 Apagar reunião</button>
      </div>

      {status !== 'running' && (
        <div className="transcribe-start">
          <label className="speaker-hint">
            Nº de falantes (opcional):
            <input
              type="number"
              min={1}
              max={20}
              value={speakerHint}
              onChange={(e) => setSpeakerHint(e.target.value)}
              placeholder="auto"
              aria-label="Número de falantes (opcional)"
            />
          </label>
          <button onClick={handleTranscribe}>
            {mode === 'final' ? 'Transcrever novamente' : 'Transcrever'}
          </button>
        </div>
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
          <CollapsibleSection title="Transcrição">
          {mode === 'final' && speakersParaNomear.length > 0 && (
            <>
              <SpeakerCount speakers={uniqueSpeakers} />
              <section className="speaker-map">
                {speakersParaNomear.map((sid) => (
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
            speakers={speakersParaNomear}
            onReassign={mode === 'final' ? reassign : undefined}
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
              {summaryStatus === 'idle' && (
                <button onClick={() => generateSummary(displaySegments, names)}>
                  Gerar ata
                </button>
              )}
              {summaryStatus === 'loading' && (
                <span className="summary-loading" role="status" aria-live="polite">
                  Gerando ata…
                </span>
              )}
              {(summaryStatus === 'done' || summaryStatus === 'error') && (
                <button onClick={() => generateSummary(displaySegments, names)}>
                  Gerar ata novamente
                </button>
              )}
            </div>
          )}
          </CollapsibleSection>

          {summaryError && (
            <p role="alert" className="error">{summaryError}</p>
          )}

          {markdown && (
            <CollapsibleSection title="Ata" className="ata-section">
              <MinutesView markdown={markdown} />
            </CollapsibleSection>
          )}
        </>
      )}

      {void ((window as Window & { __mttAddChunk?: typeof addChunk }).__mttAddChunk = addChunk)}
    </div>
  )
}
