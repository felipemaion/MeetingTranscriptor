import { useEffect, useRef, useState } from 'react'
import { useRecording } from './useRecording'
import EditableTitle from './EditableTitle'
import { useAudioSync } from './useAudioSync'
import { useSpeakerNames } from './useSpeakerNames'
import { useTranscribe } from './useTranscribe'
import { useTranscriptState } from './useTranscriptState'
import { useActiveJobs } from './useActiveJobs'
import { useSummary } from './useSummary'
import PreviewBanner from './PreviewBanner'
import SpeakerCount from './SpeakerCount'
import SpeakerRenamer from './SpeakerRenamer'
import TranscriptView from './TranscriptView'
import TranscriptVersions from './TranscriptVersions'
import MinutesView from './MinutesView'
import CollapsibleSection from './CollapsibleSection'
import { exportTxt, exportSrt, exportJson } from './export'
import { patchRecording, deleteRecording } from './storage'
import { clearSpeakerNames } from './useSpeakerNames'
import { getJob, setJob, clearJob } from './transcribeJobs'
import {
  lerHistorico,
  maisRecente,
  adicionar,
  remover,
  atualizar,
  type SavedTranscript,
} from './transcriptHistory'
import { getSettings } from '../shared/settings'

/** Id único para uma transcrição salva (com fallback p/ ambientes sem crypto). */
function novoIdTranscricao(): string {
  return globalThis.crypto?.randomUUID?.() ?? `t_${Date.now()}_${Math.round(Math.random() * 1e9)}`
}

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
  const { mode, displaySegments, speakers, finalResult, addChunk, setFinal, reassign, editText, reset } = useTranscriptState()
  const { status: summaryStatus, markdown, error: summaryError, generate: generateSummary, restore: restoreSummary } = useSummary()
  const activeJobs = useActiveJobs()
  const [title, setTitle] = useState('')
  const [speakerHint, setSpeakerHint] = useState(() => getSettings().defaultSpeakers)
  // Histórico de transcrições (datadas) + qual está sendo exibida.
  const [historico, setHistorico] = useState<SavedTranscript[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const initedRef = useRef<string | null>(null)
  // Botão de transcrever fica indisponível enquanto QUALQUER job roda (a fila
  // processa 1 por vez) — evita empilhar jobs e o efeito-cascata de restarts.
  const transcrevendo = status === 'running' || activeJobs.size > 0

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
      await patchRecording(recId, { transcript: undefined, transcripts: undefined, summary: undefined })
    }
    onDeleted?.()
  }

  // Exibe outra transcrição do histórico (sem re-transcrever).
  function handleSelectTranscript(id: string) {
    const v = historico.find((t) => t.id === id)
    if (!v) return
    setActiveId(id)
    setFinal(v.transcript)
  }

  // Apaga uma transcrição do histórico. Se era a exibida, passa para a mais
  // recente restante (ou volta ao estado inicial se não sobrar nenhuma).
  function handleDeleteTranscript(id: string) {
    if (!window.confirm('Apagar esta transcrição? Esta versão não poderá ser recuperada.')) return
    setHistorico((prev) => {
      const next = remover(prev, id)
      patchRecording(recId, { transcripts: next, transcript: undefined }).catch(() => {})
      if (id === activeId) {
        const recente = maisRecente(next)
        setActiveId(recente?.id ?? null)
        if (recente) setFinal(recente.transcript)
        else reset()
      }
      return next
    })
  }

  // Carrega o histórico de transcrições ao abrir a reunião (migra o campo legado
  // `transcript`). Exibe a mais recente. Roda uma vez por reunião.
  useEffect(() => {
    if (!recording || initedRef.current === recId) return
    initedRef.current = recId
    const h = lerHistorico(recording)
    setHistorico(h)
    const recente = maisRecente(h)
    setActiveId(recente?.id ?? null)
    if (recente) setFinal(recente.transcript)
  }, [recording, recId, setFinal])

  useEffect(() => {
    if (recording?.summary) restoreSummary(recording.summary)
  }, [recording, restoreSummary])

  // Cada transcrição concluída vira uma NOVA entrada datada no histórico (não
  // substitui as anteriores) e passa a ser a exibida.
  useEffect(() => {
    if (!result) return
    const id = novoIdTranscricao()
    setHistorico((prev) => {
      const next = adicionar(prev, result, Date.now(), id)
      patchRecording(recId, { transcripts: next, transcript: undefined }).catch(() => {})
      return next
    })
    setActiveId(id)
    setFinal(result)
  }, [result, recId, setFinal])

  // Reconecta a uma transcrição em andamento ao reabrir a reunião (o job segue
  // no backend mesmo trocando de reunião). Se o job sumiu, limpa a referência.
  useEffect(() => {
    if (!recording || status !== 'idle') return
    const saved = getJob(recId)
    if (saved) resume(saved).then((ok) => { if (!ok) clearJob(recId) })
  }, [recording, recId, status, resume])

  // Persiste/limpa a referência do job para sobreviver à troca de reunião.
  useEffect(() => { if (jobId) setJob(recId, jobId) }, [jobId, recId])
  useEffect(() => {
    if (status === 'done' || status === 'error') clearJob(recId)
  }, [status, recId])

  // Correção manual de falante: atualiza a transcrição ATIVA no histórico
  // (idempotente na restauração — regrava o mesmo conteúdo).
  useEffect(() => {
    if (!finalResult || !activeId) return
    setHistorico((prev) => {
      const next = atualizar(prev, activeId, finalResult)
      patchRecording(recId, { transcripts: next, transcript: undefined }).catch(() => {})
      return next
    })
  }, [finalResult, activeId, recId])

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
            disabled={transcrevendo}
          />
        </label>
        <button onClick={handleTranscribe} disabled={transcrevendo}>
          {mode === 'final' ? 'Transcrever novamente' : 'Transcrever'}
        </button>
        {transcrevendo && (
          <span className="transcribe-busy" role="status">Transcrição em andamento…</span>
        )}
      </div>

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
          <TranscriptVersions
            versions={historico}
            activeId={activeId}
            onSelect={handleSelectTranscript}
            onDelete={handleDeleteTranscript}
          />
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
            onEditText={mode === 'final' ? editText : undefined}
            onEditStart={() => audioRef.current?.pause()}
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
