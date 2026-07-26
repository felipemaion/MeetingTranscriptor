import { describe, it, expect } from 'vitest'
import { contarOcorrencias, substituirTodos } from '../../src/review/textReplace'
import type { Segment } from '../../src/review/types'

const seg = (id: number, text: string): Segment => ({ id, start: 0, end: 1, text, speaker: null })

const segs: Segment[] = [
  seg(0, 'O Felipi falou com o Felipi.'),
  seg(1, 'Tudo certo.'),
  seg(2, 'Felipi de novo.'),
]

describe('contarOcorrencias', () => {
  it('conta todas as ocorrências em todos os segmentos', () => {
    expect(contarOcorrencias(segs, 'Felipi')).toBe(3)
  })
  it('busca vazia conta zero', () => {
    expect(contarOcorrencias(segs, '')).toBe(0)
  })
  it('sem ocorrência conta zero', () => {
    expect(contarOcorrencias(segs, 'xyz')).toBe(0)
  })
  it('é literal — caracteres especiais não viram regex', () => {
    expect(contarOcorrencias([seg(0, 'a.b a.b')], 'a.b')).toBe(2)
    expect(contarOcorrencias([seg(0, 'axb')], 'a.b')).toBe(0)
  })
})

describe('substituirTodos', () => {
  it('substitui todas as ocorrências em todos os segmentos', () => {
    const out = substituirTodos(segs, 'Felipi', 'Felipe')
    expect(out[0].text).toBe('O Felipe falou com o Felipe.')
    expect(out[2].text).toBe('Felipe de novo.')
  })
  it('mantém intactos os segmentos sem ocorrência (mesma referência)', () => {
    const out = substituirTodos(segs, 'Felipi', 'Felipe')
    expect(out[1]).toBe(segs[1])
  })
  it('busca vazia não altera nada', () => {
    expect(substituirTodos(segs, '', 'x')).toBe(segs)
  })
  it('permite remover texto (substituto vazio)', () => {
    expect(substituirTodos([seg(0, 'aXb')], 'X', '').map((s) => s.text)).toEqual(['ab'])
  })
})
