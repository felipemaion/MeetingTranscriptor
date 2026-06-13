import { useCallback, useState } from 'react'
import type { Segment } from './types'
import type { TranscribeResult } from './useTranscribe'

type Mode = 'idle' | 'preview' | 'final'

export function useTranscriptState() {
  const [previewSegments, setPreviewSegments] = useState<Segment[]>([])
  const [finalResult, setFinalResult] = useState<TranscribeResult | null>(null)
  const [mode, setMode] = useState<Mode>('idle')

  const addChunk = useCallback((segments: Segment[]) => {
    setPreviewSegments((prev) => [...prev, ...segments])
    setMode('preview')
  }, [])

  const setFinal = useCallback((result: TranscribeResult) => {
    setFinalResult(result)
    setMode('final')
  }, [])

  const displaySegments = mode === 'final' && finalResult
    ? finalResult.segments
    : previewSegments

  const speakers = mode === 'final' && finalResult ? finalResult.speakers : []

  return { mode, displaySegments, speakers, addChunk, setFinal }
}
