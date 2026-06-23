import type { Transcript } from './types'

/** Uma transcrição salva, com a data em que foi feita (ms epoch). */
export interface SavedTranscript {
  id: string
  createdAt: number
  transcript: Transcript
}

type ComHistorico = {
  transcript?: Transcript
  transcripts?: SavedTranscript[]
  startedAt?: number
}

/**
 * Histórico de transcrições de uma gravação, da mais antiga (índice 0) para a
 * mais recente (último). Se a gravação ainda tem só o campo legado `transcript`
 * (modelo antigo, 1 transcrição), migra-o para uma entrada única — a data usada
 * é a do início da gravação.
 */
export function lerHistorico(rec: ComHistorico): SavedTranscript[] {
  if (rec.transcripts && rec.transcripts.length > 0) return rec.transcripts
  if (rec.transcript) {
    return [{ id: 'legado', createdAt: rec.startedAt ?? 0, transcript: rec.transcript }]
  }
  return []
}

export function maisRecente(historico: SavedTranscript[]): SavedTranscript | null {
  return historico.length > 0 ? historico[historico.length - 1] : null
}

export function adicionar(
  historico: SavedTranscript[],
  transcript: Transcript,
  createdAt: number,
  id: string,
): SavedTranscript[] {
  return [...historico, { id, createdAt, transcript }]
}

export function remover(historico: SavedTranscript[], id: string): SavedTranscript[] {
  return historico.filter((t) => t.id !== id)
}

export function atualizar(
  historico: SavedTranscript[],
  id: string,
  transcript: Transcript,
): SavedTranscript[] {
  return historico.map((t) => (t.id === id ? { ...t, transcript } : t))
}
