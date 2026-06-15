import { isMeetUrl } from './meetDetection'
import { isTeamsUrl } from './teamsDetection'
import { isZoomUrl } from './zoomDetection'
import { createHandlers } from './serviceWorkerHandlers'

function isSupportedUrl(url: string): boolean {
  return isMeetUrl(url) || isTeamsUrl(url) || isZoomUrl(url)
}

const { handleMessage, registerTabListeners, getIsRecording } = createHandlers(chrome, isSupportedUrl)

registerTabListeners()

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  // Filtra CALL_STARTED de URLs não suportadas (não exibe badge nem inicia captura)
  if (msg.type === 'CALL_STARTED' && !isSupportedUrl(msg.url ?? '')) return

  // GET_STATUS: resposta síncrona
  if (msg.type === 'GET_STATUS') {
    sendResponse({ isRecording: getIsRecording() })
    return false
  }

  handleMessage(msg, sendResponse).catch((err) =>
    console.error('[service-worker] handleMessage error:', err),
  )
  return false
})
