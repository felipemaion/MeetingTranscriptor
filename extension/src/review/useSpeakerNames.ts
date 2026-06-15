import { useCallback, useEffect, useState } from 'react'
import type { SpeakerNames } from './types'

function storageKey(recordingId: string) {
  return `speaker_names:${recordingId}`
}

/** Remove os nomes de falantes salvos de uma reunião (usado ao apagar). */
export function clearSpeakerNames(recordingId: string) {
  localStorage.removeItem(storageKey(recordingId))
}

export function useSpeakerNames(recordingId: string | null) {
  const [names, setNames] = useState<SpeakerNames>({})

  useEffect(() => {
    if (!recordingId) return
    const raw = localStorage.getItem(storageKey(recordingId))
    if (raw) {
      try { setNames(JSON.parse(raw)) } catch { /* ignore corrupt data */ }
    }
  }, [recordingId])

  const rename = useCallback((speakerId: string, displayName: string) => {
    if (!recordingId) return
    setNames((prev) => {
      const next = { ...prev, [speakerId]: displayName }
      localStorage.setItem(storageKey(recordingId), JSON.stringify(next))
      return next
    })
  }, [recordingId])

  return { names, rename }
}
