import { renderHook, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useActiveJobs } from '../../src/review/useActiveJobs'

beforeEach(() => vi.restoreAllMocks())

describe('useActiveJobs', () => {
  it('devolve os ids de jobs em andamento (running/queued)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ jobs: [
        { id: 'a', status: 'running' },
        { id: 'b', status: 'queued' },
        { id: 'c', status: 'done' },
      ] }),
    }))

    const { result } = renderHook(() => useActiveJobs(50))
    await waitFor(() => expect(result.current.size).toBe(2))
    expect(result.current.has('a')).toBe(true)
    expect(result.current.has('b')).toBe(true)
    expect(result.current.has('c')).toBe(false)
  })

  it('fica vazio se o backend falhar', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const { result } = renderHook(() => useActiveJobs(50))
    await new Promise((r) => setTimeout(r, 60))
    expect(result.current.size).toBe(0)
  })
})
