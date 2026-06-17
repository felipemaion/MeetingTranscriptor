import { useCallback, useEffect, useRef, useState } from 'react'
import type { Transcript } from './types'
import { backendUrl } from '../shared/settings'

const API = backendUrl()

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
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  function cleanup() {
    esRef.current?.close()
    esRef.current = null
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null }
  }

  // Fecha conexões ao desmontar (ex.: trocar de reunião) para não vazar.
  useEffect(() => cleanup, [])

  const fetchResult = useCallback(async (id: string) => {
    try {
      const res = await fetch(`${API}/api/jobs/${id}/result`)
      if (!res.ok) throw new Error('Erro ao buscar resultado')
      setResult(await res.json())
    } catch (e) {
      setError((e as Error).message)
    }
  }, [])

  const pollJob = useCallback((id: string) => {
    cleanup()
    intervalRef.current = setInterval(async () => {
      try {
        const res = await fetch(`${API}/api/jobs/${id}`)
        if (res.status === 404) {
          cleanup(); setStatus('error'); setError('Job não encontrado')
          return
        }
        if (!res.ok) return
        const job = await res.json()
        setStage(job.stage ?? null)
        setProgress(job.progress ?? 0)
        if (job.status === 'done') {
          cleanup(); setStatus('done'); fetchResult(id)
        } else if (job.status === 'error') {
          cleanup(); setStatus('error'); setError(job.error ?? 'Erro na transcrição')
        }
      } catch {
        /* mantém o polling — pode ser blip momentâneo */
      }
    }, 2000)
  }, [fetchResult])

  // Acompanha um job existente: SSE com fallback de polling.
  const attach = useCallback((id: string) => {
    cleanup()
    setStatus('running')
    setJobId(id)
    const es = new EventSource(`${API}/api/jobs/${id}/events`)
    esRef.current = es
    es.onmessage = (e) => {
      const { stage: s, progress: p } = JSON.parse(e.data)
      setStage(s)
      setProgress(p)
      if (p >= 1 || s === 'done') {
        cleanup()
        setStatus('done')
        fetchResult(id)
      }
    }
    // SSE pode cair em jobs longos (sem ser fatal). Caímos para POLLING.
    es.onerror = () => pollJob(id)
  }, [fetchResult, pollJob])

  const transcribe = useCallback(async (blob: Blob, opts: TranscribeOptions = {}) => {
    setStatus('running')
    setProgress(0)
    setError(null)

    const form = new FormData()
    form.append('file', blob, 'recording.webm')
    if (opts.language) form.append('language', opts.language)
    if (opts.minSpeakers != null) form.append('min_speakers', String(opts.minSpeakers))
    if (opts.maxSpeakers != null) form.append('max_speakers', String(opts.maxSpeakers))

    try {
      const res = await fetch(`${API}/api/transcribe`, { method: 'POST', body: form })
      if (!res.ok) throw new Error((await res.json()).error ?? 'Erro ao iniciar transcrição')
      const data = await res.json()
      attach(data.job_id)
    } catch (e) {
      setStatus('error')
      setError((e as Error).message)
    }
  }, [attach])

  // Reconecta a um job já iniciado (ao reabrir a reunião). Retorna false se o
  // job não existe mais (servidor reiniciou) — aí o chamador limpa a referência.
  const resume = useCallback(async (id: string): Promise<boolean> => {
    setStatus('running')
    setError(null)
    setJobId(id)
    let job: { status: string; stage?: string; progress?: number; error?: string }
    try {
      const res = await fetch(`${API}/api/jobs/${id}`)
      if (!res.ok) throw new Error('not found')
      job = await res.json()
    } catch {
      setStatus('idle') // job sumiu → permite transcrever de novo
      return false
    }
    setStage(job.stage ?? null)
    setProgress(job.progress ?? 0)
    if (job.status === 'done') { setStatus('done'); fetchResult(id) }
    else if (job.status === 'error') { setStatus('error'); setError(job.error ?? 'Erro') }
    else attach(id)
    return true
  }, [attach, fetchResult])

  return { status, progress, stage, jobId, result, error, transcribe, resume }
}
