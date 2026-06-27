import type { Segment } from './types'

/** Nº total de ocorrências (literais) de `find` no texto de todos os segmentos. */
export function contarOcorrencias(segments: Segment[], find: string): number {
  if (!find) return 0
  return segments.reduce((total, s) => total + (s.text.split(find).length - 1), 0)
}

/**
 * Substitui TODAS as ocorrências literais de `find` por `replace` no texto dos
 * segmentos. Devolve o array (segmentos sem ocorrência mantêm a referência;
 * busca vazia devolve o array original).
 */
export function substituirTodos(segments: Segment[], find: string, replace: string): Segment[] {
  if (!find) return segments
  return segments.map((s) =>
    s.text.includes(find) ? { ...s, text: s.text.split(find).join(replace) } : s,
  )
}
