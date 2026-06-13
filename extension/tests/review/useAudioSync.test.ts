import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { useAudioSync } from '../../src/review/useAudioSync'
import type { Segment } from '../../src/review/types'

const segments: Segment[] = [
  { id: 0, start: 0,   end: 3,   text: 'Boa tarde.', speaker: 'SPEAKER_00' },
  { id: 1, start: 3.1, end: 6,   text: 'Tudo bem?', speaker: 'SPEAKER_01' },
  { id: 2, start: 6.2, end: 9,   text: 'Tudo bem!', speaker: 'SPEAKER_00' },
]

function makeAudio(currentTime = 0) {
  return {
    currentTime,
    play: vi.fn().mockResolvedValue(undefined),
    pause: vi.fn(),
  } as unknown as HTMLAudioElement
}

describe('useAudioSync', () => {
  it('seekTo define currentTime e dispara play', async () => {
    const audio = makeAudio()
    const { result } = renderHook(() => useAudioSync(audio, segments))
    await act(async () => result.current.seekTo(segments[1]))
    expect(audio.currentTime).toBe(3.1)
    expect(audio.play).toHaveBeenCalled()
  })

  it('activeSeg é null antes do seek', () => {
    const audio = makeAudio()
    const { result } = renderHook(() => useAudioSync(audio, segments))
    expect(result.current.activeSeg).toBeNull()
  })

  it('activeSeg atualiza conforme currentTime via onTimeUpdate', () => {
    const audio = makeAudio(4.0)
    const { result } = renderHook(() => useAudioSync(audio, segments))
    act(() => result.current.onTimeUpdate())
    expect(result.current.activeSeg).toBe(1)
  })

  it('activeSeg é null quando currentTime não cobre nenhum segmento', () => {
    const audio = makeAudio(99)
    const { result } = renderHook(() => useAudioSync(audio, segments))
    act(() => result.current.onTimeUpdate())
    expect(result.current.activeSeg).toBeNull()
  })
})
