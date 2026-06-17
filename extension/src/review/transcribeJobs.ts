// Guarda o job de transcrição em andamento por reunião, para reconectar ao
// reabrir (a transcrição segue no backend mesmo trocando de reunião).
const key = (recordingId: string) => `tx_job:${recordingId}`

export function getJob(recordingId: string): string | null {
  return localStorage.getItem(key(recordingId))
}

export function setJob(recordingId: string, jobId: string): void {
  localStorage.setItem(key(recordingId), jobId)
}

export function clearJob(recordingId: string): void {
  localStorage.removeItem(key(recordingId))
}
