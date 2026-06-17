import { useState } from 'react'
import type { Segment, SpeakerNames } from './types'
import { backendUrl, getSettings } from '../shared/settings'

const API = backendUrl()

export type SummaryStatus = 'idle' | 'loading' | 'done' | 'error'

function speakerLabel(speaker: string | null, names: SpeakerNames): string {
  if (!speaker) return 'Desconhecido'
  return names[speaker] ?? `Falante ${parseInt(speaker.replace('SPEAKER_', ''), 10) + 1}`
}

function buildTranscript(segments: Segment[], names: SpeakerNames): string {
  return segments.map(s => `${speakerLabel(s.speaker, names)}: ${s.text}`).join('\n')
}

export function useSummary() {
  const [status, setStatus] = useState<SummaryStatus>('idle')
  const [markdown, setMarkdown] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function generate(segments: Segment[], names: SpeakerNames) {
    setStatus('loading')
    setError(null)
    try {
      const res = await fetch(`${API}/api/summary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: buildTranscript(segments, names), model: getSettings().ataModel }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Erro ao gerar ata')
      setMarkdown(data.markdown)
      setStatus('done')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro desconhecido')
      setStatus('error')
    }
  }

  /** Hidrata a ata já salva (ao reabrir uma reunião) sem chamar o backend. */
  function restore(saved: string) {
    setMarkdown(saved)
    setStatus('done')
  }

  return { status, markdown, error, generate, restore }
}
