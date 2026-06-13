import { useEffect, useState } from 'react'
import { getRecording } from './storage'
import type { Recording } from './storage'

export function useRecording(id: string | null) {
  const [recording, setRecording] = useState<Recording | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) { setLoading(false); return }
    let url: string
    getRecording(id)
      .then((rec) => {
        url = URL.createObjectURL(rec.blob)
        setRecording(rec)
        setAudioUrl(url)
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [id])

  return { recording, audioUrl, loading, error }
}
