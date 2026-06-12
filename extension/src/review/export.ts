import type { Segment, SpeakerNames } from './types'

function speakerLabel(speaker: string | null, names: SpeakerNames): string {
  if (!speaker) return 'Desconhecido'
  return names[speaker] ?? `Falante ${parseInt(speaker.replace('SPEAKER_', ''), 10) + 1}`
}

export function exportTxt(segments: Segment[], names: SpeakerNames): string {
  return segments.map((s) => `${speakerLabel(s.speaker, names)}: ${s.text}`).join('\n')
}

function toSrtTime(secs: number): string {
  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  const s = Math.floor(secs % 60)
  const ms = Math.round((secs % 1) * 1000)
  return `${pad(h)}:${pad(m)}:${pad(s)},${ms.toString().padStart(3, '0')}`
}

function pad(n: number) { return n.toString().padStart(2, '0') }

export function exportSrt(segments: Segment[], names: SpeakerNames): string {
  return segments.map((s, i) =>
    `${i + 1}\n${toSrtTime(s.start)} --> ${toSrtTime(s.end)}\n${speakerLabel(s.speaker, names)}: ${s.text}`
  ).join('\n\n')
}

export function exportJson(segments: Segment[], names: SpeakerNames): string {
  return JSON.stringify({ segments, speakerNames: names }, null, 2)
}
