import { buildAudioGraph } from './audioGraph'
import { buildRecording } from './captureSession'
import { saveRecording } from '../storage/recordings'

const MIME_TYPE = 'audio/webm;codecs=opus'

interface Session {
  recorder: MediaRecorder
  recId: string
  tabUrl: string
  startedAt: number
  chunks: Blob[]
}

let session: Session | null = null

async function startCapture(msg: {
  streamId: string
  recId: string
  tabUrl: string
  startedAt: number
}): Promise<void> {
  // Áudio da aba via tabCapture streamId
  const tabStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      mandatory: {
        chromeMediaSource: 'tab',
        chromeMediaSourceId: msg.streamId,
      },
    } as MediaStreamConstraints['audio'],
    video: false,
  })

  // Microfone (para mixar com a aba)
  const micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })

  const ctx = new AudioContext()
  const dest = buildAudioGraph(ctx, tabStream, micStream, { micGain: 0.7 })

  const recorder = new MediaRecorder(dest.stream, { mimeType: MIME_TYPE })
  const chunks: Blob[] = []

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data)
  }

  recorder.onstop = async () => {
    const blob = new Blob(chunks, { type: MIME_TYPE })
    const rec = buildRecording(msg.recId, msg.tabUrl, msg.startedAt, blob, MIME_TYPE)
    await saveRecording(rec)
    chrome.runtime.sendMessage({ type: 'RECORDING_SAVED', recId: msg.recId })
  }

  session = { recorder, recId: msg.recId, tabUrl: msg.tabUrl, startedAt: msg.startedAt, chunks }
  recorder.start(5000) // chunk a cada 5 s (usado para streaming futuro)
}

function stopCapture(): void {
  if (session) {
    session.recorder.stop()
    session = null
  }
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'START_CAPTURE') {
    startCapture(msg as { streamId: string; recId: string; tabUrl: string; startedAt: number }).catch(
      (err) => console.error('[offscreen] startCapture failed:', err),
    )
  }
  if (msg.type === 'STOP_CAPTURE') {
    stopCapture()
  }
})
