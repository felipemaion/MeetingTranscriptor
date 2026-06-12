export interface Recording {
  id: string
  title: string
  url: string
  startedAt: number
  durationMs: number
  mimeType: string
  blob: Blob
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

export async function saveRecording(rec: Recording): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const req = tx.objectStore(STORE).put(rec)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}
