import { renderHook, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useSummaryActive } from '../../src/review/useSummaryActive'

beforeEach(() => vi.restoreAllMocks())

describe('useSummaryActive', () => {
  it('true quando há ata sendo gerada (active > 0)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ active: 1 }),
    }))
    const { result } = renderHook(() => useSummaryActive(50))
    await waitFor(() => expect(result.current).toBe(true))
  })

  it('false quando nenhuma ata está sendo gerada (active 0)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ active: 0 }),
    }))
    const { result } = renderHook(() => useSummaryActive(50))
    await new Promise((r) => setTimeout(r, 60))
    expect(result.current).toBe(false)
  })

  it('false se o backend falhar', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const { result } = renderHook(() => useSummaryActive(50))
    await new Promise((r) => setTimeout(r, 60))
    expect(result.current).toBe(false)
  })
})
