import { renderHook, act, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useTranscribe } from '../../src/review/useTranscribe'

const API = 'http://127.0.0.1:8765'

// EventSource precisa ser mockado como CLASSE (construível com `new`); um
// vi.fn() com mockImplementation não é construtor no vitest 4.
let capturedES: MockEventSource | null = null

class MockEventSource {
  onmessage: ((e: MessageEvent) => void) | null = null
  onerror: ((e: Event) => void) | null = null
  close = vi.fn()
  constructor(public url: string) {
    capturedES = this
  }
}

beforeEach(() => {
  vi.restoreAllMocks()
  capturedES = null
  vi.stubGlobal('EventSource', MockEventSource as unknown as typeof EventSource)
})

function stubFetchJobId(jobId = 'job-abc') {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
    ok: true,
    json: async () => ({ job_id: jobId }),
  }))
}

describe('useTranscribe', () => {
  it('inicia com estado idle', () => {
    const { result } = renderHook(() => useTranscribe())
    expect(result.current.status).toBe('idle')
    expect(result.current.progress).toBe(0)
  })

  it('chama POST /api/transcribe com o blob e retorna job_id', async () => {
    stubFetchJobId()
    const blob = new Blob(['audio'], { type: 'audio/webm' })

    const { result } = renderHook(() => useTranscribe())
    act(() => { result.current.transcribe(blob) })

    await waitFor(() => expect(result.current.status).toBe('running'))
    expect(fetch).toHaveBeenCalledWith(`${API}/api/transcribe`, expect.any(Object))
  })

  it('atualiza progresso via evento SSE', async () => {
    stubFetchJobId()
    const blob = new Blob(['audio'], { type: 'audio/webm' })

    const { result } = renderHook(() => useTranscribe())
    act(() => { result.current.transcribe(blob) })
    await waitFor(() => expect(result.current.status).toBe('running'))

    act(() => {
      capturedES?.onmessage?.({ data: JSON.stringify({ stage: 'transcribe', progress: 0.5 }) } as MessageEvent)
    })

    expect(result.current.progress).toBe(0.5)
  })

  it('resume reconecta a um job em andamento', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ status: 'running', stage: 'transcribe', progress: 0.4 }),
    }))
    const { result } = renderHook(() => useTranscribe())

    let ok: boolean | undefined
    await act(async () => { ok = await result.current.resume('job-existente') })

    expect(ok).toBe(true)
    expect(result.current.status).toBe('running')
    expect(result.current.jobId).toBe('job-existente')
    expect(capturedES).not.toBeNull() // anexou o SSE
  })

  it('resume devolve false quando o job não existe mais', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({ ok: false, status: 404 }))
    const { result } = renderHook(() => useTranscribe())

    let ok: boolean | undefined
    await act(async () => { ok = await result.current.resume('job-sumido') })

    expect(ok).toBe(false)
    expect(result.current.status).toBe('idle')
  })

  it('define status done quando progresso = 1', async () => {
    stubFetchJobId()
    const blob = new Blob(['audio'], { type: 'audio/webm' })

    const { result } = renderHook(() => useTranscribe())
    act(() => { result.current.transcribe(blob) })
    await waitFor(() => expect(result.current.status).toBe('running'))

    act(() => {
      capturedES?.onmessage?.({ data: JSON.stringify({ stage: 'done', progress: 1 }) } as MessageEvent)
    })

    expect(result.current.status).toBe('done')
    expect(result.current.jobId).toBe('job-abc')
  })
})
