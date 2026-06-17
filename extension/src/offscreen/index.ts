import { buildAudioGraph } from './audioGraph'
import { buildRecording } from './captureSession'
import { saveRecording } from '../storage/recordings'
import { getSettings } from '../shared/settings'

const MIME_TYPE = 'audio/webm;codecs=opus'

interface Session {
  recorder: MediaRecorder
  release: () => void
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

  // Encerra qualquer sessão anterior e LIBERA o stream da aba — senão o Chrome
  // recusa: "Cannot capture a tab with an active stream".
  if (session) stopCapture()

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
    micGain: getSettings().micGain,
    tabOnly: !micStream,
  })

  const recorder = new MediaRecorder(dest.stream, { mimeType: MIME_TYPE })
  const chunks: Blob[] = []

  // Salva o que já foi gravado no IndexedDB. Chamado periodicamente (não só no
  // fim): se o service worker do MV3 morrer e o stop nunca chegar, a gravação
  // NÃO se perde — fica salva até o último flush e aparece em "Minhas Reuniões".
  async function flush(final: boolean): Promise<void> {
    const blob = new Blob(chunks, { type: MIME_TYPE })
    if (blob.size === 0) return
    try {
      const rec = buildRecording(msg.recId, msg.tabUrl, msg.startedAt, blob, MIME_TYPE)
      await saveRecording(rec)
      console.log('[offscreen] gravação salva', msg.recId, blob.size, 'bytes', final ? '(final)' : '(parcial)')
      if (final) chrome.runtime.sendMessage({ type: 'RECORDING_SAVED', recId: msg.recId })
    } catch (err) {
      console.error('[offscreen] falha ao salvar:', err)
      if (final) chrome.runtime.sendMessage({ type: 'RECORDING_ERROR', error: String(err) })
    }
  }

  const FLUSH_EVERY = 4 // ~20 s (chunk a cada 5 s) — perde no máximo ~20 s num crash

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data)
    if (chunks.length % FLUSH_EVERY === 0) void flush(false)
  }

  // Libera o stream da aba + microfone e fecha o AudioContext. Essencial: sem
  // isso a aba continua "em captura" e a próxima gravação falha.
  const release = () => {
    tabStream.getTracks().forEach((t) => t.stop())
    micStream?.getTracks().forEach((t) => t.stop())
    ctx.close().catch(() => { /* já fechado */ })
  }

  recorder.onstop = async () => {
    await flush(true)
    release()
    session = null
  }

  session = { recorder, release }
  recorder.start(5000) // chunk a cada 5 s
  console.log('[offscreen] MediaRecorder iniciado')
}

function stopCapture(): void {
  if (!session) {
    console.warn('[offscreen] STOP_CAPTURE sem sessão ativa')
    return
  }
  if (session.recorder.state !== 'inactive') {
    session.recorder.stop() // dispara onstop: salva + libera streams + zera sessão
  } else {
    session.release()
    session = null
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
