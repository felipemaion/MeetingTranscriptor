// Cabeçalho determinístico da ata: dados da reunião vêm da gravação, não do
// LLM (que pode omitir). O prompt padrão instrui o modelo a NÃO criar título.
import type { Segment, SpeakerNames } from './types'

export interface MeetingMeta {
  title: string
  startedAt: number   // epoch ms
  durationMs: number
}

export function speakerLabel(speaker: string | null, names: SpeakerNames): string {
  if (!speaker) return 'Desconhecido'
  return names[speaker] ?? `Falante ${parseInt(speaker.replace('SPEAKER_', ''), 10) + 1}`
}

/** Participantes únicos, na ordem da primeira fala. */
export function participantes(segments: Segment[], names: SpeakerNames): string[] {
  const vistos: string[] = []
  for (const s of segments) {
    const label = speakerLabel(s.speaker, names)
    if (!vistos.includes(label)) vistos.push(label)
  }
  return vistos
}

function formatarData(epochMs: number): string {
  const d = new Date(epochMs)
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return `${d.toLocaleDateString('pt-BR')}, ${hora}`
}

function formatarDuracao(ms: number): string {
  const totalMin = Math.round(ms / 60000)
  const h = Math.floor(totalMin / 60)
  const min = totalMin % 60
  return h > 0 ? `${h}h ${min.toString().padStart(2, '0')}min` : `${min}min`
}

export function cabecalhoAta(meta: MeetingMeta, segments: Segment[], names: SpeakerNames): string {
  return [
    `# Ata — ${meta.title}`,
    '',
    `**Data:** ${formatarData(meta.startedAt)}`,
    `**Duração:** ${formatarDuracao(meta.durationMs)}`,
    `**Participantes:** ${participantes(segments, names).join(', ')}`,
    '',
  ].join('\n')
}
