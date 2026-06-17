import type { Segment, SpeakerNames } from './types'

interface Props {
  segments: Segment[]
  speakerNames: SpeakerNames
  activeSeg: number | null
  onSegClick: (seg: Segment) => void
  /** Falantes disponíveis (para reatribuição). */
  speakers?: string[]
  /** Reatribui o falante de um conjunto de segmentos (o turno clicado). */
  onReassign?: (segmentIds: number[], speakerId: string) => void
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

/** Ids dos segmentos do turno que começa em `idx` (mesmo falante em sequência). */
function turnSegmentIds(segments: Segment[], idx: number): number[] {
  const sp = segments[idx].speaker
  const ids: number[] = []
  for (let j = idx; j < segments.length && segments[j].speaker === sp; j++) {
    ids.push(segments[j].id)
  }
  return ids
}

export default function TranscriptView({
  segments, speakerNames, activeSeg, onSegClick, speakers = [], onReassign,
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
            {onReassign && speakerChanged ? (
              <select
                className="speaker speaker-select"
                aria-label="Reatribuir falante deste turno"
                value={seg.speaker ?? '__unknown__'}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => {
                  e.stopPropagation()
                  const ids = turnSegmentIds(segments, idx)
                  const v = e.target.value
                  onReassign(ids, v === '__new__' ? nextSpeakerId(speakers) : v)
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
            <span className="text">{seg.text}</span>
          </div>
        )
      })}
    </div>
  )
}
