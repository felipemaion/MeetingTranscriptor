import { renderHook, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { useRecording } from '../../src/review/useRecording'

vi.mock('../../src/review/storage', () => ({
  getRecording: vi.fn().mockResolvedValue({
    id: 'abc-123',
    title: 'Reunião teste',
    url: 'https://meet.google.com/abc',
    startedAt: 1718200000000,
    durationMs: 60000,
    mimeType: 'audio/webm;codecs=opus',
    blob: new Blob(['audio'], { type: 'audio/webm' }),
  }),
}))

describe('useRecording', () => {
  it('carrega a gravação pelo id', async () => {
    const { result } = renderHook(() => useRecording('abc-123'))
    await waitFor(() => expect(result.current.recording).not.toBeNull())
    expect(result.current.recording?.id).toBe('abc-123')
    expect(result.current.recording?.title).toBe('Reunião teste')
  })

  it('expõe estado de loading inicialmente', () => {
    const { result } = renderHook(() => useRecording('abc-123'))
    expect(result.current.loading).toBe(true)
  })

  it('expõe objectURL para o blob', async () => {
    const { result } = renderHook(() => useRecording('abc-123'))
    await waitFor(() => expect(result.current.audioUrl).not.toBeNull())
    expect(result.current.audioUrl).toMatch(/^blob:/)
  })
})
