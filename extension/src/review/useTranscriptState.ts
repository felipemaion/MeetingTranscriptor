import { useCallback, useState } from 'react'
import type { Segment } from './types'
import type { TranscribeResult } from './useTranscribe'
import { substituirTodos } from './textReplace'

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

  // Volta ao estado inicial (ex.: ao apagar a última transcrição) — some o
  // transcript exibido e reaparece o botão "Transcrever".
  const reset = useCallback(() => {
    setFinalResult(null)
    setPreviewSegments([])
    setMode('idle')
  }, [])

  // Reatribui o falante de um conjunto de segmentos (correção manual). Recalcula
  // a lista de falantes (some quem ficou sem fala, entra o falante novo).
  const reassign = useCallback((segmentIds: number[], speakerId: string) => {
    setFinalResult((prev) => {
      if (!prev) return prev
      const ids = new Set(segmentIds)
      const segments = prev.segments.map((s) =>
        ids.has(s.id) ? { ...s, speaker: speakerId } : s,
      )
      const speakers = [...new Set(segments.map((s) => s.speaker).filter((s): s is string => !!s))]
      return { ...prev, segments, speakers }
    })
  }, [])

  // Edita o texto de um segmento (correção manual da transcrição). Persiste via
  // o mesmo efeito que salva finalResult na versão ativa do histórico.
  const editText = useCallback((segmentId: number, text: string) => {
    setFinalResult((prev) => {
      if (!prev) return prev
      const segments = prev.segments.map((s) =>
        s.id === segmentId ? { ...s, text } : s,
      )
      return { ...prev, segments }
    })
  }, [])

  // Localizar e substituir: troca todas as ocorrências de `find` no texto de
  // todos os segmentos. Persiste via o mesmo efeito que salva finalResult.
  const replaceAll = useCallback((find: string, replace: string) => {
    setFinalResult((prev) => {
      if (!prev || !find) return prev
      return { ...prev, segments: substituirTodos(prev.segments, find, replace) }
    })
  }, [])

  const displaySegments = mode === 'final' && finalResult
    ? finalResult.segments
    : previewSegments

  const speakers = mode === 'final' && finalResult ? finalResult.speakers : []

  return { mode, displaySegments, speakers, finalResult, addChunk, setFinal, reassign, editText, replaceAll, reset }
}
