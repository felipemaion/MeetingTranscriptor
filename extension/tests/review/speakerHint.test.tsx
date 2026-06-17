import { renderHook, act, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useTranscribe } from '../../src/review/useTranscribe'
import { speakerHintOptions } from '../../src/review/RecordingReview'

class MockEventSource {
  onmessage: ((e: MessageEvent) => void) | null = null
  onerror: ((e: Event) => void) | null = null
  close = vi.fn()
  constructor(public url: string) {}
}

beforeEach(() => {
  vi.restoreAllMocks()
  vi.stubGlobal('EventSource', MockEventSource as unknown as typeof EventSource)
})

describe('speakerHintOptions', () => {
  it('converte número exato em min/max iguais', () => {
    expect(speakerHintOptions('2')).toEqual({ minSpeakers: 2, maxSpeakers: 2 })
  })
  it('ignora vazio/zero/inválido', () => {
    expect(speakerHintOptions('')).toEqual({})
    expect(speakerHintOptions('0')).toEqual({})
    expect(speakerHintOptions('abc')).toEqual({})
  })
})

describe('useTranscribe envia a dica de falantes', () => {
  it('inclui min_speakers/max_speakers no FormData quando fornecidos', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ job_id: 'j1' }) })
    vi.stubGlobal('fetch', fetchMock)

    const { result } = renderHook(() => useTranscribe())
    act(() => { result.current.transcribe(new Blob(['a']), { minSpeakers: 2, maxSpeakers: 2 }) })
    await waitFor(() => expect(result.current.status).toBe('running'))

    const form = fetchMock.mock.calls[0][1].body as FormData
    expect(form.get('min_speakers')).toBe('2')
    expect(form.get('max_speakers')).toBe('2')
  })
})
