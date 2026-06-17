import { getAllRecordings, saveRecording } from './storage'
import type { Recording } from './storage'
import type { Transcript } from './types'

const SPEAKER_PREFIX = 'speaker_names:'

export interface BackupRecording {
  id: string
  title: string
  url: string
  startedAt: number
  durationMs: number
  mimeType: string
  blobBase64: string
  transcript?: Transcript
  summary?: string
  speakerNames?: Record<string, string>
}

export interface BackupFile {
  app: 'MeetingTranscriptor'
  version: 1
  exportedAt: number
  recordings: BackupRecording[]
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

function base64ToBlob(base64: string, mime: string): Blob {
  const bin = atob(base64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

function readSpeakerNames(id: string): Record<string, string> | undefined {
  const raw = localStorage.getItem(SPEAKER_PREFIX + id)
  if (!raw) return undefined
  try { return JSON.parse(raw) } catch { return undefined }
}

/** Monta o backup de TODAS as reuniões (áudio + transcrição + ata + nomes). */
export async function buildBackup(exportedAt: number): Promise<BackupFile> {
  const recs = await getAllRecordings()
  const recordings = await Promise.all(recs.map(async (r): Promise<BackupRecording> => ({
    id: r.id,
    title: r.title,
    url: r.url,
    startedAt: r.startedAt,
    durationMs: r.durationMs,
    mimeType: r.mimeType,
    blobBase64: await blobToBase64(r.blob),
    transcript: r.transcript,
    summary: r.summary,
    speakerNames: readSpeakerNames(r.id),
  })))
  return { app: 'MeetingTranscriptor', version: 1, exportedAt, recordings }
}

/** Restaura um backup no IndexedDB. Retorna quantas reuniões foram importadas. */
export async function importBackup(file: BackupFile): Promise<number> {
  if (file?.app !== 'MeetingTranscriptor' || !Array.isArray(file.recordings)) {
    throw new Error('Arquivo de backup inválido')
  }
  let importadas = 0
  for (const r of file.recordings) {
    const rec: Recording = {
      id: r.id,
      title: r.title,
      url: r.url,
      startedAt: r.startedAt,
      durationMs: r.durationMs,
      mimeType: r.mimeType,
      blob: base64ToBlob(r.blobBase64, r.mimeType),
      ...(r.transcript ? { transcript: r.transcript } : {}),
      ...(r.summary ? { summary: r.summary } : {}),
    }
    await saveRecording(rec)
    if (r.speakerNames) {
      localStorage.setItem(SPEAKER_PREFIX + r.id, JSON.stringify(r.speakerNames))
    }
    importadas++
  }
  return importadas
}
