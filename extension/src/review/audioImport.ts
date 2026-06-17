import { saveRecording } from './storage'
import type { Recording } from './storage'

/** Duração (ms) do áudio via <audio>; 0 se não der para ler (formato/erro). */
function probeDuration(blob: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob)
    const audio = document.createElement('audio')
    const done = (ms: number) => { URL.revokeObjectURL(url); resolve(ms) }
    audio.preload = 'metadata'
    audio.onloadedmetadata = () => done(Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : 0)
    audio.onerror = () => done(0)
    // rede de segurança: nunca trava a importação
    setTimeout(() => done(0), 8000)
    audio.src = url
  })
}

/** Monta o registro de uma gravação a partir de um arquivo importado (puro). */
export function buildImportedRecording(file: File, id: string, durationMs: number, now: number): Recording {
  return {
    id,
    title: file.name.replace(/\.[^.]+$/, '') || 'Áudio importado',
    url: '',
    startedAt: file.lastModified || now,
    durationMs,
    mimeType: file.type || 'audio/mpeg',
    blob: file,
  }
}

/**
 * Importa um arquivo de áudio como uma reunião: salva no IndexedDB para
 * aparecer em "Minhas Reuniões" e poder ser transcrito/resumido como qualquer
 * gravação. Retorna o id da nova gravação.
 */
export async function importAudioRecording(
  file: File,
  probe: (b: Blob) => Promise<number> = probeDuration,
): Promise<string> {
  const durationMs = await probe(file)
  const rec = buildImportedRecording(file, crypto.randomUUID(), durationMs, Date.now())
  await saveRecording(rec)
  return rec.id
}
