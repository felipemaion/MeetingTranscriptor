import { useState } from 'react'
import type { Segment, SpeakerNames } from './types'
import { backendUrl, getSettings } from '../shared/settings'
import { cabecalhoAta, speakerLabel } from './ataHeader'
import type { MeetingMeta } from './ataHeader'

const API = backendUrl()

export type SummaryStatus = 'idle' | 'loading' | 'done' | 'error'

function buildTranscript(segments: Segment[], names: SpeakerNames): string {
  return segments.map(s => `${speakerLabel(s.speaker, names)}: ${s.text}`).join('\n')
}

export interface SummaryResult {
  markdown: string
  model: string
}

export function useSummary() {
  const [status, setStatus] = useState<SummaryStatus>('idle')
  const [markdown, setMarkdown] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Resultado de uma geração NOVA (não setado por restore) — o chamador usa
  // para acrescentar a ata ao histórico com a data e o modelo certos.
  const [result, setResult] = useState<SummaryResult | null>(null)

  async function generate(segments: Segment[], names: SpeakerNames, meta?: MeetingMeta) {
    setStatus('loading')
    setError(null)
    const { ataModel: model, ataPrompt } = getSettings()
    try {
      const res = await fetch(`${API}/api/summary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: buildTranscript(segments, names),
          model,
          ...(ataPrompt.trim() ? { prompt: ataPrompt } : {}),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Erro ao gerar ata')
      // Cabeçalho da reunião gerado pelo app (determinístico) + ata do modelo.
      const md = meta ? `${cabecalhoAta(meta, segments, names)}\n${data.markdown}` : data.markdown
      setMarkdown(md)
      setResult({ markdown: md, model })
      setStatus('done')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro desconhecido')
      setStatus('error')
    }
  }

  /** Hidrata uma ata já salva (ao reabrir/navegar) sem chamar o backend. */
  function restore(saved: string) {
    setMarkdown(saved)
    setStatus('done')
  }

  /** Limpa a ata exibida (ex.: ao apagar a última do histórico). */
  function clear() {
    setMarkdown(null)
    setResult(null)
    setStatus('idle')
  }

  return { status, markdown, error, result, generate, restore, clear }
}
