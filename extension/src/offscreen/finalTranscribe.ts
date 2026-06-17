import { backendUrl } from '../shared/settings'

const API_BASE = backendUrl()

function mimeToExt(mimeType: string): string {
  if (mimeType.startsWith('audio/webm')) return 'webm'
  if (mimeType.startsWith('audio/ogg')) return 'ogg'
  return 'webm'
}

export function buildTranscribeFormData(blob: Blob, mimeType: string): FormData {
  const ext = mimeToExt(mimeType)
  const file = new File([blob], `recording.${ext}`, { type: mimeType })
  const fd = new FormData()
  fd.append('file', file)
  return fd
}

export async function postFinalTranscribe(blob: Blob, mimeType: string): Promise<string> {
  const fd = buildTranscribeFormData(blob, mimeType)
  const res = await fetch(`${API_BASE}/api/transcribe`, { method: 'POST', body: fd })
  if (!res.ok) throw new Error(String(res.status))
  const data = await res.json()
  return data.job_id as string
}
