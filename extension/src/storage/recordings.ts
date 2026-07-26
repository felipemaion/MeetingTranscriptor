const DB_NAME = 'mtt'
const DB_VERSION = 1
const STORE = 'recordings'

/**
 * Intervalo em que um participante esteve "falando" na UI da reunião, lido do
 * DOM da aba (Meet/Teams/Zoom). Tempos relativos a `Recording.startedAt`, em ms
 * — mesmo t=0 dos timestamps da transcrição, o que permite fundir nome (DOM) com
 * as fronteiras de turno da diarização. Ver content/activeSpeaker/.
 */
export interface SpeakerEvent {
  name: string
  startMs: number
  endMs: number
}

export interface Recording {
  id: string
  title: string
  url: string
  startedAt: number
  durationMs: number
  mimeType: string
  blob: Blob
  /** Preenchidos pela review-ui após transcrever / gerar ata (ver review/storage.ts). */
  transcript?: unknown
  summary?: string
  /** Timeline de falante ativo capturada do DOM durante a gravação. */
  speakerTimeline?: SpeakerEvent[]
}

export type RecordingMeta = Omit<Recording, 'blob'>

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function saveRecording(rec: Recording): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const req = tx.objectStore(STORE).put(rec)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

export async function getRecording(id: string): Promise<Recording> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(id)
    req.onsuccess = () => {
      if (req.result == null) reject(new Error(`Recording not found: ${id}`))
      else resolve(req.result as Recording)
    }
    req.onerror = () => reject(req.error)
  })
}

export async function listRecordings(): Promise<RecordingMeta[]> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).getAll()
    req.onsuccess = () => {
      const results: RecordingMeta[] = (req.result as Recording[]).map(
        ({ blob: _blob, ...meta }) => meta,
      )
      resolve(results)
    }
    req.onerror = () => reject(req.error)
  })
}
