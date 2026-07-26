/** Uma ata salva, com a data em que foi gerada e o modelo usado. */
export interface SavedSummary {
  id: string
  createdAt: number
  model: string
  markdown: string
}

type ComHistorico = {
  summary?: string
  summaries?: SavedSummary[]
}

/**
 * Histórico de atas de uma gravação, da mais antiga (índice 0) à mais recente
 * (último). Migra o campo legado `summary` (modelo antigo, 1 ata) para uma
 * entrada única — sem data nem modelo conhecidos.
 */
export function lerHistoricoAtas(rec: ComHistorico): SavedSummary[] {
  if (rec.summaries && rec.summaries.length > 0) return rec.summaries
  if (rec.summary) {
    return [{ id: 'legado', createdAt: 0, model: 'desconhecido', markdown: rec.summary }]
  }
  return []
}

export function ataMaisRecente(historico: SavedSummary[]): SavedSummary | null {
  return historico.length > 0 ? historico[historico.length - 1] : null
}

export function adicionarAta(
  historico: SavedSummary[],
  markdown: string,
  model: string,
  createdAt: number,
  id: string,
): SavedSummary[] {
  return [...historico, { id, createdAt, model, markdown }]
}

export function removerAta(historico: SavedSummary[], id: string): SavedSummary[] {
  return historico.filter((a) => a.id !== id)
}
