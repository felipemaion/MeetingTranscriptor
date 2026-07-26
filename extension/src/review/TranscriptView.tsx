import type { Segment, SpeakerNames } from './types'
import EditableSegmentText from './EditableSegmentText'

interface Props {
  segments: Segment[]
  speakerNames: SpeakerNames
  activeSeg: number | null
  onSegClick: (seg: Segment) => void
  /** Falantes disponíveis (para reatribuição). */
  speakers?: string[]
  /** Reatribui o falante de um conjunto de segmentos (o turno clicado). */
  onReassign?: (segmentIds: number[], speakerId: string) => void
  /** Edita o texto de um segmento (correção manual). Habilita a edição inline. */
  onEditText?: (segmentId: number, text: string) => void
  /** Chamado ao iniciar a edição de um trecho — usado para pausar o áudio. */
  onEditStart?: () => void
}

function formatTime(secs: number): string {
  const m = Math.floor(secs / 60).toString().padStart(2, '0')
  const s = Math.floor(secs % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

function speakerLabel(speaker: string | null, names: SpeakerNames): string {
  if (!speaker) return 'Desconhecido'
  if (names[speaker]) return names[speaker]
  const n = parseInt(speaker.replace('SPEAKER_', ''), 10)
  return `Falante ${n + 1}`
}

/** Próximo id de falante livre (ex.: SPEAKER_03) para "novo falante". */
export function nextSpeakerId(speakers: string[]): string {
  const nums = speakers
    .map((s) => parseInt(s.replace('SPEAKER_', ''), 10))
    .filter((n) => !Number.isNaN(n))
  const next = (nums.length ? Math.max(...nums) : -1) + 1
  return `SPEAKER_${String(next).padStart(2, '0')}`
}

export default function TranscriptView({
  segments, speakerNames, activeSeg, onSegClick, speakers = [], onReassign,
  onEditText, onEditStart,
}: Props) {
  return (
    <div className="transcript-view">
      {segments.map((seg, idx) => {
        const speakerChanged = seg.speaker !== segments[idx - 1]?.speaker
        return (
          <div
            key={seg.id}
            className={`transcript-line${activeSeg === seg.id ? ' active' : ''}`}
            onClick={() => onSegClick(seg)}
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && onSegClick(seg)}
          >
            <span className="ts">{formatTime(seg.start)}</span>
            {onReassign ? (
              // Reatribuição POR LINHA: a diarização às vezes funde dois
              // falantes num bloco; cada fala pode ser corrigida individualmente.
              <select
                className="speaker speaker-select"
                aria-label="Reatribuir falante desta fala"
                value={seg.speaker ?? '__unknown__'}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => {
                  e.stopPropagation()
                  const v = e.target.value
                  onReassign([seg.id], v === '__new__' ? nextSpeakerId(speakers) : v)
                }}
              >
                {seg.speaker == null && <option value="__unknown__">Desconhecido</option>}
                {speakers.map((sp) => (
                  <option key={sp} value={sp}>{speakerLabel(sp, speakerNames)}</option>
                ))}
                <option value="__new__">+ Novo falante</option>
              </select>
            ) : (
              <span className="speaker">
                {speakerChanged ? `${speakerLabel(seg.speaker, speakerNames)}:` : ''}
              </span>
            )}
            {onEditText ? (
              <EditableSegmentText
                value={seg.text}
                onSave={(t) => onEditText(seg.id, t)}
                onEditStart={onEditStart}
              />
            ) : (
              <span className="text">{seg.text}</span>
            )}
          </div>
        )
      })}
    </div>
  )
}
