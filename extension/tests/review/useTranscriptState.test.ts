import { renderHook, act } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { useTranscriptState } from '../../src/review/useTranscriptState'
import type { Segment } from '../../src/review/types'
import type { TranscribeResult } from '../../src/review/useTranscribe'

const chunk1: Segment[] = [
  { id: 0, start: 0,    end: 5,    text: 'Boa tarde.', speaker: null },
  { id: 1, start: 5.1,  end: 10,   text: 'Tudo bem?', speaker: null },
]
const chunk2: Segment[] = [
  { id: 2, start: 10.2, end: 15,   text: 'Tudo sim!', speaker: null },
]
const finalResult: TranscribeResult = {
  duration: 20,
  language: 'pt',
  speakers: ['SPEAKER_00', 'SPEAKER_01'],
  segments: [
    { id: 0, start: 0,    end: 5,    text: 'Boa tarde.', speaker: 'SPEAKER_00' },
    { id: 1, start: 5.1,  end: 10,   text: 'Tudo bem?', speaker: 'SPEAKER_01' },
    { id: 2, start: 10.2, end: 15,   text: 'Tudo sim!', speaker: 'SPEAKER_00' },
  ],
}

describe('useTranscriptState', () => {
  it('inicia em modo idle sem segmentos', () => {
    const { result } = renderHook(() => useTranscriptState())
    expect(result.current.mode).toBe('idle')
    expect(result.current.displaySegments).toEqual([])
  })

  it('addChunk acumula segmentos e muda para preview', () => {
    const { result } = renderHook(() => useTranscriptState())
    act(() => result.current.addChunk(chunk1))
    expect(result.current.mode).toBe('preview')
    expect(result.current.displaySegments).toHaveLength(2)
  })

  it('múltiplos addChunk acumulam todos os segmentos em ordem', () => {
    const { result } = renderHook(() => useTranscriptState())
    act(() => result.current.addChunk(chunk1))
    act(() => result.current.addChunk(chunk2))
    expect(result.current.displaySegments).toHaveLength(3)
    expect(result.current.displaySegments[2].text).toBe('Tudo sim!')
  })

  it('em modo preview os segmentos têm speaker null', () => {
    const { result } = renderHook(() => useTranscriptState())
    act(() => result.current.addChunk(chunk1))
    result.current.displaySegments.forEach((s) => expect(s.speaker).toBeNull())
  })

  it('setFinal muda modo para final e substitui displaySegments', () => {
    const { result } = renderHook(() => useTranscriptState())
    act(() => result.current.addChunk(chunk1))
    act(() => result.current.setFinal(finalResult))
    expect(result.current.mode).toBe('final')
    expect(result.current.displaySegments).toHaveLength(3)
    expect(result.current.displaySegments[0].speaker).toBe('SPEAKER_00')
  })

  it('setFinal funciona mesmo sem preview prévio', () => {
    const { result } = renderHook(() => useTranscriptState())
    act(() => result.current.setFinal(finalResult))
    expect(result.current.mode).toBe('final')
    expect(result.current.displaySegments).toEqual(finalResult.segments)
  })

  it('speakers vem do finalResult quando em modo final', () => {
    const { result } = renderHook(() => useTranscriptState())
    act(() => result.current.addChunk(chunk1))
    act(() => result.current.setFinal(finalResult))
    expect(result.current.speakers).toEqual(['SPEAKER_00', 'SPEAKER_01'])
  })

  it('speakers é vazio em modo preview (sem diarização)', () => {
    const { result } = renderHook(() => useTranscriptState())
    act(() => result.current.addChunk(chunk1))
    expect(result.current.speakers).toEqual([])
  })
})

  it('replaceAll substitui o texto em todos os segmentos do finalResult', () => {
    const { result } = renderHook(() => useTranscriptState())
    act(() => result.current.setFinal({
      ...finalResult,
      segments: [
        { id: 0, start: 0, end: 5, text: 'Oi Felipi.', speaker: 'SPEAKER_00' },
        { id: 1, start: 5, end: 10, text: 'Felipi falou.', speaker: 'SPEAKER_01' },
      ],
    }))
    act(() => result.current.replaceAll('Felipi', 'Felipe'))
    expect(result.current.displaySegments.map((s) => s.text)).toEqual(['Oi Felipe.', 'Felipe falou.'])
  })
