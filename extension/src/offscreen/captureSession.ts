import type { Recording } from '../storage/recordings'

export function buildRecordingTitle(tabUrl: string, startedAt: number): string {
  const d = new Date(startedAt)
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  return `Reunião — ${dd}/${mm} ${hh}:${min}`
}

export function buildRecording(
  recId: string,
  tabUrl: string,
  startedAt: number,
  blob: Blob,
  mimeType: string,
): Recording {
  return {
    id: recId,
    title: buildRecordingTitle(tabUrl, startedAt),
    url: tabUrl,
    startedAt,
    durationMs: Date.now() - startedAt,
    mimeType,
    blob,
  }
}
