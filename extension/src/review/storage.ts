import type { Transcript } from './types'
import type { SavedTranscript } from './transcriptHistory'
import type { SavedSummary } from './summaryHistory'

export interface Recording {
  id: string
  title: string
  url: string
  startedAt: number
  durationMs: number
  mimeType: string
  blob: Blob
  /** @deprecated Modelo antigo (1 transcrição). Migrado para `transcripts` na
   *  leitura (ver transcriptHistory.lerHistorico). Mantido p/ compatibilidade. */
  transcript?: Transcript
  /** Histórico de transcrições, da mais antiga à mais recente, cada uma datada. */
  transcripts?: SavedTranscript[]
  /** @deprecated Modelo antigo (1 ata). Migrado para `summaries` na leitura
   *  (ver summaryHistory.lerHistoricoAtas). Mantido p/ compatibilidade. */
  summary?: string
  /** Histórico de atas, da mais antiga à mais recente, cada uma com data e modelo. */
  summaries?: SavedSummary[]
}

export interface RecordingMeta extends Omit<Recording, 'blob'> {}

const DB_NAME = 'mtt'
const DB_VERSION = 1
const STORE = 'recordings'

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function getRecording(id: string): Promise<Recording> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).get(id)
    req.onsuccess = () => (req.result ? resolve(req.result) : reject(new Error(`Recording ${id} not found`)))
    req.onerror = () => reject(req.error)
  })
}

export async function listRecordings(): Promise<RecordingMeta[]> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).getAll()
    req.onsuccess = () => resolve(req.result.map(({ blob: _b, ...meta }) => meta))
    req.onerror = () => reject(req.error)
  })
}

/** Todas as gravações COM o blob (usado pelo backup/exportação). */
export async function getAllRecordings(): Promise<Recording[]> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).getAll()
    req.onsuccess = () => resolve(req.result as Recording[])
    req.onerror = () => reject(req.error)
  })
}

export async function saveRecording(rec: Recording): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const req = tx.objectStore(STORE).put(rec)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

/** Remove a gravação inteira (registro + blob de áudio) do IndexedDB. */
export async function deleteRecording(id: string): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const req = tx.objectStore(STORE).delete(id)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

/**
 * Atualiza campos de uma gravação já salva sem reescrever o blob inteiro do
 * chamador: lê o registro atual, mescla o `patch` e regrava. Usado para
 * persistir título editado, transcrição e ata.
 */
export async function patchRecording(
  id: string,
  patch: Partial<Omit<Recording, 'id'>>,
): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    const getReq = store.get(id)
    getReq.onsuccess = () => {
      if (!getReq.result) {
        reject(new Error(`Recording ${id} not found`))
        return
      }
      const putReq = store.put({ ...getReq.result, ...patch })
      putReq.onsuccess = () => resolve()
      putReq.onerror = () => reject(putReq.error)
    }
    getReq.onerror = () => reject(getReq.error)
  })
}
