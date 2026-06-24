import { describe, it, expect } from 'vitest'
import {
  lerHistoricoAtas,
  ataMaisRecente,
  adicionarAta,
  removerAta,
  type SavedSummary,
} from '../../src/review/summaryHistory'

const ata = (id: string, createdAt: number, model = 'sonnet'): SavedSummary => ({
  id,
  createdAt,
  model,
  markdown: `# ata ${id}`,
})

describe('lerHistoricoAtas', () => {
  it('devolve o array summaries quando existe', () => {
    const h = [ata('a', 1), ata('b', 2)]
    expect(lerHistoricoAtas({ summaries: h })).toBe(h)
  })

  it('migra o campo legado summary para uma entrada (modelo desconhecido)', () => {
    const h = lerHistoricoAtas({ summary: '# antiga' })
    expect(h).toHaveLength(1)
    expect(h[0].markdown).toBe('# antiga')
    expect(h[0].model).toBe('desconhecido')
    expect(h[0].createdAt).toBe(0)
  })

  it('sem ata alguma devolve vazio', () => {
    expect(lerHistoricoAtas({})).toEqual([])
  })

  it('prefere summaries ao campo legado', () => {
    const h = [ata('a', 1)]
    expect(lerHistoricoAtas({ summaries: h, summary: '# x' })).toBe(h)
  })
})

describe('ataMaisRecente', () => {
  it('devolve a última (mais recente por último)', () => {
    expect(ataMaisRecente([ata('a', 1), ata('b', 2)])?.id).toBe('b')
  })
  it('vazio devolve null', () => {
    expect(ataMaisRecente([])).toBeNull()
  })
})

describe('adicionarAta', () => {
  it('acrescenta ao fim sem mutar, preservando modelo e data', () => {
    const h = [ata('a', 1)]
    const next = adicionarAta(h, '# nova', 'opus', 5, 'b')
    expect(next).toHaveLength(2)
    expect(next[1]).toMatchObject({ id: 'b', createdAt: 5, model: 'opus', markdown: '# nova' })
    expect(h).toHaveLength(1)
  })
})

describe('removerAta', () => {
  it('tira a entrada pelo id', () => {
    const h = [ata('a', 1), ata('b', 2)]
    expect(removerAta(h, 'a').map((t) => t.id)).toEqual(['b'])
  })
})
