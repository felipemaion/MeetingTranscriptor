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

function getTabStream(streamId: string): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: {
      mandatory: {
        chromeMediaSource: 'tab',
        chromeMediaSourceId: streamId,
      },
    } as MediaStreamConstraints['audio'],
    video: false,
  })
}

async function startCapture(msg: {
  streamId: string
  recId: string
  tabUrl: string
  startedAt: number
}): Promise<void> {
  console.log('[offscreen] startCapture', msg.recId)

  // Áudio da aba (essencial).
  const tabStream = await getTabStream(msg.streamId)
  console.log('[offscreen] áudio da aba OK')

  // Microfone é OPCIONAL: no offscreen o getUserMedia do mic pode ser bloqueado
  // (sem UI para permissão). Se falhar, gravamos só a aba em vez de abortar tudo.
  let micStream: MediaStream | null = null
  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
    console.log('[offscreen] microfone OK')
  } catch (err) {
    const e = err as DOMException
    console.warn(`[offscreen] microfone indisponível (${e.name}: ${e.message}) — gravando só a aba`)
  }

  const ctx = new AudioContext()
  await ctx.resume().catch(() => { /* alguns contextos já iniciam ativos */ })

  // Capturar o áudio da aba o DESVIA da saída — o usuário deixaria de ouvir os
  // outros participantes. Reproduzimos a aba de volta nas caixas (só a aba; o
  // microfone NÃO, senão o usuário ouviria a própria voz com eco).
  ctx.createMediaStreamSource(tabStream).connect(ctx.destination)

  const dest = buildAudioGraph(ctx, tabStream, micStream ?? new MediaStream(), {
    micGain: 0.7,
    tabOnly: !micStream,
  })

  const recorder = new MediaRecorder(dest.stream, { mimeType: MIME_TYPE })
  const chunks: Blob[] = []

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data)
  }

  recorder.onstop = async () => {
    try {
      const blob = new Blob(chunks, { type: MIME_TYPE })
      const rec = buildRecording(msg.recId, msg.tabUrl, msg.startedAt, blob, MIME_TYPE)
      await saveRecording(rec)
      console.log('[offscreen] gravação salva', msg.recId, blob.size, 'bytes')
      chrome.runtime.sendMessage({ type: 'RECORDING_SAVED', recId: msg.recId })
    } catch (err) {
      console.error('[offscreen] falha ao salvar:', err)
      chrome.runtime.sendMessage({ type: 'RECORDING_ERROR', error: String(err) })
    }
  }

  session = { recorder, recId: msg.recId, tabUrl: msg.tabUrl, startedAt: msg.startedAt, chunks }
  recorder.start(5000) // chunk a cada 5 s
  console.log('[offscreen] MediaRecorder iniciado')
}

function stopCapture(): void {
  if (session) {
    session.recorder.stop() // dispara onstop (salva + avisa o SW)
    session = null
  } else {
    console.warn('[offscreen] STOP_CAPTURE sem sessão ativa')
  }
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'START_CAPTURE') {
    startCapture(msg as { streamId: string; recId: string; tabUrl: string; startedAt: number }).catch(
      (err) => {
        console.error('[offscreen] startCapture falhou:', err)
        chrome.runtime.sendMessage({ type: 'RECORDING_ERROR', error: String(err) })
      },
    )
  }
  if (msg.type === 'STOP_CAPTURE') {
    stopCapture()
  }
})
