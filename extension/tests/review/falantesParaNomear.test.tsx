import { describe, it, expect } from 'vitest'
import { falantesParaNomear } from '../../src/review/RecordingReview'

describe('falantesParaNomear', () => {
  it('mantém os falantes detectados quando não há nº pedido', () => {
    expect(falantesParaNomear(['SPEAKER_00', 'SPEAKER_01'], NaN)).toEqual([
      'SPEAKER_00',
      'SPEAKER_01',
    ])
  })

  it('completa até o nº pedido quando a detecção achou menos', () => {
    // Pedi 5, sistema detectou 2 → 5 slots para nomear.
    expect(falantesParaNomear(['SPEAKER_00', 'SPEAKER_01'], 5)).toEqual([
      'SPEAKER_00',
      'SPEAKER_01',
      'SPEAKER_02',
      'SPEAKER_03',
      'SPEAKER_04',
    ])
  })

  it('não corta falantes detectados acima do nº pedido', () => {
    // Pedi 2, mas a diarização achou 3 → mantém os 3.
    expect(falantesParaNomear(['SPEAKER_00', 'SPEAKER_01', 'SPEAKER_02'], 2)).toEqual([
      'SPEAKER_00',
      'SPEAKER_01',
      'SPEAKER_02',
    ])
  })

  it('remove duplicatas e ordena por número', () => {
    expect(falantesParaNomear(['SPEAKER_02', 'SPEAKER_00', 'SPEAKER_02'], NaN)).toEqual([
      'SPEAKER_00',
      'SPEAKER_02',
    ])
  })

  it('nº pedido inválido (<1) é ignorado', () => {
    expect(falantesParaNomear(['SPEAKER_00'], 0)).toEqual(['SPEAKER_00'])
  })
})
