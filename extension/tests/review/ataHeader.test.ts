import { describe, it, expect } from 'vitest'
import { cabecalhoAta, participantes } from '../../src/review/ataHeader'

const segments = [
  { id: 0, start: 0, end: 2, text: 'Olá.', speaker: 'SPEAKER_01' },
  { id: 1, start: 2, end: 5, text: 'Oi!', speaker: 'SPEAKER_00' },
  { id: 2, start: 5, end: 8, text: 'Vamos lá.', speaker: 'SPEAKER_01' },
  { id: 3, start: 8, end: 9, text: '...', speaker: null },
]
const names = { SPEAKER_00: 'Felipe' }

describe('participantes', () => {
  it('lista únicos, na ordem da primeira fala, com nome ou rótulo padrão', () => {
    expect(participantes(segments, names)).toEqual(['Falante 2', 'Felipe', 'Desconhecido'])
  })
})

describe('cabecalhoAta', () => {
  const meta = {
    title: 'Reunião Delga — Go Live',
    startedAt: new Date(2026, 6, 2, 16, 33).getTime(),
    durationMs: 72 * 60000,
  }

  it('monta título, data, duração e participantes', () => {
    const h = cabecalhoAta(meta, segments, names)
    expect(h).toContain('# Ata — Reunião Delga — Go Live')
    expect(h).toContain('**Data:** 02/07/2026, 16:33')
    expect(h).toContain('**Duração:** 1h 12min')
    expect(h).toContain('**Participantes:** Falante 2, Felipe, Desconhecido')
  })

  it('duração menor que 1h fica só em minutos', () => {
    const h = cabecalhoAta({ ...meta, durationMs: 42 * 60000 }, segments, names)
    expect(h).toContain('**Duração:** 42min')
  })
})
