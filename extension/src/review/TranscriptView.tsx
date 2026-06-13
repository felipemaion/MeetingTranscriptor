import type { Segment, SpeakerNames } from './types'

interface Props {
  segments: Segment[]
  speakerNames: SpeakerNames
  activeSeg: number | null
  onSegClick: (seg: Segment) => void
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

export default function TranscriptView({ segments, speakerNames, activeSeg, onSegClick }: Props) {
  return (
    <ol className="transcript-view">
      {segments.map((seg) => (
        <li
          key={seg.id}
          className={`turn${activeSeg === seg.id ? ' active' : ''}`}
          onClick={() => onSegClick(seg)}
        >
          <span className="turn-label">{speakerLabel(seg.speaker, speakerNames)}:</span>
          <span className="turn-time">{formatTime(seg.start)}</span>
          <span className="turn-text">{seg.text}</span>
        </li>
      ))}
    </ol>
  )
}
