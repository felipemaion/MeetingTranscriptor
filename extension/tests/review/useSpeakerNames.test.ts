import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useSpeakerNames } from '../../src/review/useSpeakerNames'

const storageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: vi.fn((k: string) => store[k] ?? null),
    setItem: vi.fn((k: string, v: string) => { store[k] = v }),
    clear: () => { store = {} },
  }
})()

beforeEach(() => {
  storageMock.clear()
  vi.stubGlobal('localStorage', storageMock)
})

describe('useSpeakerNames', () => {
  it('inicia com mapa vazio', () => {
    const { result } = renderHook(() => useSpeakerNames('rec-1'))
    expect(result.current.names).toEqual({})
  })

  it('renomeia um falante e propaga o mapa', () => {
    const { result } = renderHook(() => useSpeakerNames('rec-1'))
    act(() => result.current.rename('SPEAKER_00', 'Felipe'))
    expect(result.current.names['SPEAKER_00']).toBe('Felipe')
  })

  it('persiste no localStorage chaveado por recordingId', () => {
    const { result } = renderHook(() => useSpeakerNames('rec-1'))
    act(() => result.current.rename('SPEAKER_00', 'Felipe'))
    expect(storageMock.setItem).toHaveBeenCalledWith(
      'speaker_names:rec-1',
      JSON.stringify({ SPEAKER_00: 'Felipe' })
    )
  })

  it('carrega mapa existente do localStorage', () => {
    storageMock.getItem.mockReturnValueOnce(JSON.stringify({ SPEAKER_00: 'Ana' }))
    const { result } = renderHook(() => useSpeakerNames('rec-1'))
    expect(result.current.names['SPEAKER_00']).toBe('Ana')
  })
})
