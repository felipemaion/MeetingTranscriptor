import { renderHook, act, render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { useTranscriptState } from '../../src/review/useTranscriptState'
import TranscriptView, { nextSpeakerId } from '../../src/review/TranscriptView'
import type { Segment } from '../../src/review/types'

const result = {
  duration: 10, language: 'pt', speakers: ['SPEAKER_00', 'SPEAKER_01'],
  segments: [
    { id: 0, start: 0, end: 2, text: 'a', speaker: 'SPEAKER_00' },
    { id: 1, start: 2, end: 4, text: 'b', speaker: 'SPEAKER_00' },
    { id: 2, start: 4, end: 6, text: 'c', speaker: 'SPEAKER_01' },
  ],
}

describe('useTranscriptState.reassign', () => {
  it('muda o falante dos segmentos indicados', () => {
    const { result: hook } = renderHook(() => useTranscriptState())
    act(() => hook.current.setFinal(result))
    act(() => hook.current.reassign([2], 'SPEAKER_00'))
    expect(hook.current.displaySegments[2].speaker).toBe('SPEAKER_00')
    // SPEAKER_01 ficou sem falas → some da lista
    expect(hook.current.speakers).toEqual(['SPEAKER_00'])
  })

  it('aceita um falante novo, adicionando-o à lista', () => {
    const { result: hook } = renderHook(() => useTranscriptState())
    act(() => hook.current.setFinal(result))
    act(() => hook.current.reassign([1], 'SPEAKER_02'))
    expect(hook.current.speakers).toContain('SPEAKER_02')
  })
})

describe('nextSpeakerId', () => {
  it('retorna o próximo id livre', () => {
    expect(nextSpeakerId(['SPEAKER_00', 'SPEAKER_01'])).toBe('SPEAKER_02')
    expect(nextSpeakerId([])).toBe('SPEAKER_00')
  })
})

describe('TranscriptView reatribuição (opt-in)', () => {
  const segs: Segment[] = result.segments

  it('mostra um select de falante por fala quando onReassign é passado', () => {
    render(
      <TranscriptView segments={segs} speakerNames={{}} activeSeg={null}
        onSegClick={() => {}} speakers={['SPEAKER_00', 'SPEAKER_01']} onReassign={() => {}} />,
    )
    // um select por linha (permite corrigir uma fala isolada dentro de um bloco)
    expect(screen.getAllByRole('combobox', { name: /reatribuir falante/i }).length).toBe(3)
  })

  it('reatribui apenas a fala (segmento) escolhida', () => {
    const onReassign = vi.fn()
    render(
      <TranscriptView segments={segs} speakerNames={{}} activeSeg={null}
        onSegClick={() => {}} speakers={['SPEAKER_00', 'SPEAKER_01']} onReassign={onReassign} />,
    )
    // 2º select = segmento 1 (mesmo bloco do SPEAKER_00, mas corrigível sozinho)
    const segundo = screen.getAllByRole('combobox')[1]
    fireEvent.change(segundo, { target: { value: 'SPEAKER_01' } })
    expect(onReassign).toHaveBeenCalledWith([1], 'SPEAKER_01')
  })

  it('sem onReassign mantém o rótulo de texto (compatibilidade)', () => {
    render(<TranscriptView segments={segs} speakerNames={{}} activeSeg={null} onSegClick={() => {}} />)
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.getAllByText(/Falante 1:/).length).toBeGreaterThan(0)
  })
})
