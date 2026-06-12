import { renderHook, act, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useTranscribe } from '../../src/review/useTranscribe'

const API = 'http://127.0.0.1:8765'

beforeEach(() => vi.restoreAllMocks())

describe('useTranscribe', () => {
  it('inicia com estado idle', () => {
    const { result } = renderHook(() => useTranscribe())
    expect(result.current.status).toBe('idle')
    expect(result.current.progress).toBe(0)
  })

  it('chama POST /api/transcribe com o blob e retorna job_id', async () => {
    const blob = new Blob(['audio'], { type: 'audio/webm' })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ job_id: 'job-abc' }),
    }))

    const mockES = { onmessage: null as unknown, onerror: null as unknown, close: vi.fn() }
    vi.stubGlobal('EventSource', vi.fn().mockReturnValue(mockES))

    const { result } = renderHook(() => useTranscribe())
    act(() => { result.current.transcribe(blob) })

    await waitFor(() => expect(result.current.status).toBe('running'))
    expect(fetch).toHaveBeenCalledWith(`${API}/api/transcribe`, expect.any(Object))
  })

  it('atualiza progresso via evento SSE', async () => {
    const blob = new Blob(['audio'], { type: 'audio/webm' })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ job_id: 'job-abc' }),
    }))

    let capturedES: { onmessage: ((e: MessageEvent) => void) | null; close: () => void } = { onmessage: null, close: vi.fn() }
    vi.stubGlobal('EventSource', vi.fn().mockImplementation(() => {
      capturedES = { onmessage: null, close: vi.fn() }
      return capturedES
    }))

    const { result } = renderHook(() => useTranscribe())
    act(() => { result.current.transcribe(blob) })
    await waitFor(() => expect(result.current.status).toBe('running'))

    act(() => {
      if (capturedES.onmessage) {
        capturedES.onmessage({ data: JSON.stringify({ stage: 'transcribe', progress: 0.5 }) } as MessageEvent)
      }
    })

    expect(result.current.progress).toBe(0.5)
  })

  it('define status done quando progresso = 1', async () => {
    const blob = new Blob(['audio'], { type: 'audio/webm' })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ job_id: 'job-abc' }),
    }))

    let capturedES: { onmessage: ((e: MessageEvent) => void) | null; close: () => void } = { onmessage: null, close: vi.fn() }
    vi.stubGlobal('EventSource', vi.fn().mockImplementation(() => {
      capturedES = { onmessage: null, close: vi.fn() }
      return capturedES
    }))

    const { result } = renderHook(() => useTranscribe())
    act(() => { result.current.transcribe(blob) })
    await waitFor(() => expect(result.current.status).toBe('running'))

    act(() => {
      if (capturedES.onmessage) {
        capturedES.onmessage({ data: JSON.stringify({ stage: 'done', progress: 1 }) } as MessageEvent)
      }
    })

    expect(result.current.status).toBe('done')
    expect(result.current.jobId).toBe('job-abc')
  })
})
