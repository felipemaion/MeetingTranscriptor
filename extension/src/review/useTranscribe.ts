import { useCallback, useRef, useState } from 'react'
import type { Transcript } from './types'

const API = 'http://127.0.0.1:8765'

type Status = 'idle' | 'running' | 'done' | 'error'

export type TranscribeResult = Transcript

export interface TranscribeOptions {
  language?: string
  minSpeakers?: number
  maxSpeakers?: number
}

export function useTranscribe() {
  const [status, setStatus] = useState<Status>('idle')
  const [progress, setProgress] = useState(0)
  const [stage, setStage] = useState<string | null>(null)
  const [jobId, setJobId] = useState<string | null>(null)
  const [result, setResult] = useState<TranscribeResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const esRef = useRef<EventSource | null>(null)

  const transcribe = useCallback(async (blob: Blob, opts: TranscribeOptions = {}) => {
    setStatus('running')
    setProgress(0)
    setError(null)

    const form = new FormData()
    form.append('file', blob, 'recording.webm')
    if (opts.language) form.append('language', opts.language)
    if (opts.minSpeakers != null) form.append('min_speakers', String(opts.minSpeakers))
    if (opts.maxSpeakers != null) form.append('max_speakers', String(opts.maxSpeakers))

    let id: string
    try {
      const res = await fetch(`${API}/api/transcribe`, { method: 'POST', body: form })
      if (!res.ok) throw new Error((await res.json()).error ?? 'Erro ao iniciar transcrição')
      const data = await res.json()
      id = data.job_id
      setJobId(id)
    } catch (e) {
      setStatus('error')
      setError((e as Error).message)
      return
    }

    const es = new EventSource(`${API}/api/jobs/${id}/events`)
    esRef.current = es
    es.onmessage = (e) => {
      const { stage: s, progress: p } = JSON.parse(e.data)
      setStage(s)
      setProgress(p)
      if (p >= 1 || s === 'done') {
        es.close()
        setStatus('done')
        fetchResult(id)
      }
    }
    // SSE pode cair em jobs longos (sem ser fatal: o backend continua). Em vez
    // de falhar, caímos para POLLING do job até concluir e buscamos o resultado.
    es.onerror = () => {
      es.close()
      pollJob(id)
    }
  }, [])

  function pollJob(id: string) {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${API}/api/jobs/${id}`)
        if (!res.ok) return
        const job = await res.json()
        setStage(job.stage ?? null)
        setProgress(job.progress ?? 0)
        if (job.status === 'done') {
          clearInterval(interval)
          setStatus('done')
          fetchResult(id)
        } else if (job.status === 'error') {
          clearInterval(interval)
          setStatus('error')
          setError(job.error ?? 'Erro na transcrição')
        }
      } catch {
        /* mantém o polling — pode ser blip momentâneo */
      }
    }, 2000)
  }

  async function fetchResult(id: string) {
    try {
      const res = await fetch(`${API}/api/jobs/${id}/result`)
      if (!res.ok) throw new Error('Erro ao buscar resultado')
      setResult(await res.json())
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return { status, progress, stage, jobId, result, error, transcribe }
}
