import { describe, it, expect } from 'vitest'
import {
  lerHistorico,
  maisRecente,
  adicionar,
  remover,
  atualizar,
  type SavedTranscript,
} from '../../src/review/transcriptHistory'
import type { Transcript } from '../../src/review/types'

const tx = (lang = 'pt'): Transcript => ({
  duration: 1,
  language: lang,
  speakers: ['SPEAKER_00'],
  segments: [],
})

const entrada = (id: string, createdAt: number): SavedTranscript => ({
  id,
  createdAt,
  transcript: tx(),
})

describe('lerHistorico', () => {
  it('devolve o array transcripts quando existe', () => {
    const h = [entrada('a', 1), entrada('b', 2)]
    expect(lerHistorico({ transcripts: h })).toBe(h)
  })

  it('migra o campo legado transcript para uma entrada única', () => {
    const legado = tx('en')
    const h = lerHistorico({ transcript: legado, startedAt: 1234 })
    expect(h).toHaveLength(1)
    expect(h[0].transcript).toBe(legado)
    expect(h[0].createdAt).toBe(1234)
  })

  it('sem transcrição alguma devolve vazio', () => {
    expect(lerHistorico({})).toEqual([])
  })

  it('prefere transcripts ao campo legado', () => {
    const h = [entrada('a', 1)]
    expect(lerHistorico({ transcripts: h, transcript: tx() })).toBe(h)
  })
})

describe('maisRecente', () => {
  it('devolve a última entrada (mais recente por último)', () => {
    expect(maisRecente([entrada('a', 1), entrada('b', 2)])?.id).toBe('b')
  })
  it('vazio devolve null', () => {
    expect(maisRecente([])).toBeNull()
  })
})

describe('adicionar', () => {
  it('acrescenta ao fim sem mutar o original', () => {
    const h = [entrada('a', 1)]
    const next = adicionar(h, tx(), 5, 'b')
    expect(next).toHaveLength(2)
    expect(next[1].id).toBe('b')
    expect(next[1].createdAt).toBe(5)
    expect(h).toHaveLength(1) // imutável
  })
})

describe('remover', () => {
  it('tira a entrada pelo id', () => {
    const h = [entrada('a', 1), entrada('b', 2)]
    expect(remover(h, 'a').map((t) => t.id)).toEqual(['b'])
  })
})

describe('atualizar', () => {
  it('troca a transcrição da entrada pelo id, mantendo as outras', () => {
    const h = [entrada('a', 1), entrada('b', 2)]
    const nova = tx('fr')
    const next = atualizar(h, 'b', nova)
    expect(next[0]).toBe(h[0])
    expect(next[1].transcript).toBe(nova)
    expect(next[1].id).toBe('b')
  })
})
