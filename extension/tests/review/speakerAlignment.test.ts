import { describe, it, expect } from 'vitest'
import {
  nameForSegment,
  buildSpeakerNamesFromTimeline,
} from '../../src/review/speakerAlignment'
import type { Segment } from '../../src/review/types'
import type { SpeakerEvent } from '../../src/storage/recordings'

function seg(id: number, start: number, end: number, speaker: string | null): Segment {
  return { id, start, end, text: '', speaker }
}

describe('nameForSegment', () => {
  const timeline: SpeakerEvent[] = [
    { name: 'João', startMs: 0, endMs: 5000 },
    { name: 'Maria', startMs: 5000, endMs: 10000 },
  ]

  it('escolhe o nome com maior sobreposição temporal', () => {
    // segmento 1–4s cai inteiro no intervalo do João
    expect(nameForSegment(seg(0, 1, 4, 'SPEAKER_00'), timeline)).toBe('João')
    // segmento 6–9s cai no da Maria
    expect(nameForSegment(seg(1, 6, 9, 'SPEAKER_01'), timeline)).toBe('Maria')
  })

  it('em cima da fronteira, vence quem tem mais sobreposição', () => {
    // 4–7s: 1s de João, 2s de Maria → Maria
    expect(nameForSegment(seg(2, 4, 7, 'SPEAKER_00'), timeline)).toBe('Maria')
  })

  it('retorna null quando não há sobreposição', () => {
    expect(nameForSegment(seg(3, 20, 25, 'SPEAKER_00'), timeline)).toBeNull()
  })
})

describe('buildSpeakerNamesFromTimeline', () => {
  it('mapeia cada falante acústico para o nome majoritário do DOM', () => {
    const segments: Segment[] = [
      seg(0, 0, 4, 'SPEAKER_00'), // João
      seg(1, 5, 9, 'SPEAKER_01'), // Maria
      seg(2, 11, 14, 'SPEAKER_00'), // João de novo
    ]
    const timeline: SpeakerEvent[] = [
      { name: 'João', startMs: 0, endMs: 5000 },
      { name: 'Maria', startMs: 5000, endMs: 10000 },
      { name: 'João', startMs: 10000, endMs: 15000 },
    ]
    expect(buildSpeakerNamesFromTimeline(segments, timeline)).toEqual({
      SPEAKER_00: 'João',
      SPEAKER_01: 'Maria',
    })
  })

  it('decide por maioria quando um cluster tem nomes divergentes', () => {
    const segments: Segment[] = [
      seg(0, 0, 1, 'SPEAKER_00'), // João
      seg(1, 2, 3, 'SPEAKER_00'), // João
      seg(2, 6, 7, 'SPEAKER_00'), // Maria (minoria → ignorada)
    ]
    const timeline: SpeakerEvent[] = [
      { name: 'João', startMs: 0, endMs: 5000 },
      { name: 'Maria', startMs: 5000, endMs: 10000 },
    ]
    expect(buildSpeakerNamesFromTimeline(segments, timeline)).toEqual({
      SPEAKER_00: 'João',
    })
  })

  it('ignora segmentos sem falante acústico', () => {
    const segments: Segment[] = [seg(0, 0, 4, null)]
    const timeline: SpeakerEvent[] = [{ name: 'João', startMs: 0, endMs: 5000 }]
    expect(buildSpeakerNamesFromTimeline(segments, timeline)).toEqual({})
  })

  it('timeline vazia não produz nomes', () => {
    const segments: Segment[] = [seg(0, 0, 4, 'SPEAKER_00')]
    expect(buildSpeakerNamesFromTimeline(segments, [])).toEqual({})
  })
})
