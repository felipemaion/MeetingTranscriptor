import { useCallback, useState } from 'react'
import type { Segment } from './types'

export function useAudioSync(audio: HTMLAudioElement | null, segments: Segment[]) {
  const [activeSeg, setActiveSeg] = useState<number | null>(null)

  const seekTo = useCallback(async (seg: Segment) => {
    if (!audio) return
    audio.currentTime = seg.start
    await audio.play()
  }, [audio])

  const onTimeUpdate = useCallback(() => {
    if (!audio) return
    const t = audio.currentTime
    const found = segments.find((s) => t >= s.start && t < s.end)
    setActiveSeg(found?.id ?? null)
  }, [audio, segments])

  return { activeSeg, seekTo, onTimeUpdate }
}
