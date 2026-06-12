import { describe, it, expect } from 'vitest'
import { exportTxt, exportSrt, exportJson } from '../../src/review/export'
import type { Segment } from '../../src/review/types'

const segments: Segment[] = [
  { id: 0, start: 0,   end: 2.5, text: 'Boa tarde.', speaker: 'SPEAKER_00' },
  { id: 1, start: 3.0, end: 5.0, text: 'Tudo bem?', speaker: 'SPEAKER_01' },
]
const names = { SPEAKER_00: 'Felipe', SPEAKER_01: 'Ana' }

describe('exportTxt', () => {
  it('formata cada segmento como "Nome: texto"', () => {
    const out = exportTxt(segments, names)
    expect(out).toContain('Felipe: Boa tarde.')
    expect(out).toContain('Ana: Tudo bem?')
  })
})

describe('exportSrt', () => {
  it('gera blocos SRT numerados com timecodes', () => {
    const out = exportSrt(segments, names)
    expect(out).toContain('1\n00:00:00,000 --> 00:00:02,500')
    expect(out).toContain('2\n00:00:03,000 --> 00:00:05,000')
  })

  it('inclui o nome do falante no texto SRT', () => {
    const out = exportSrt(segments, names)
    expect(out).toContain('Felipe: Boa tarde.')
  })
})

describe('exportJson', () => {
  it('serializa segments + mapa de nomes', () => {
    const out = exportJson(segments, names)
    const parsed = JSON.parse(out)
    expect(parsed.segments).toHaveLength(2)
    expect(parsed.speakerNames).toEqual(names)
  })
})
