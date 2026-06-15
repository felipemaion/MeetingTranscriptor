import { isMeetUrl } from './meetDetection'
import { isTeamsUrl } from './teamsDetection'
import { isZoomUrl } from './zoomDetection'
import { createHandlers } from './serviceWorkerHandlers'
import { updateMeetingBadge } from './badgeController'

function isSupportedUrl(url: string): boolean {
  return isMeetUrl(url) || isTeamsUrl(url) || isZoomUrl(url)
}

const { handleMessage, registerTabListeners, getIsRecording } = createHandlers(chrome, isSupportedUrl)

registerTabListeners()

// Detecção de reunião por URL (robusta, independe de idioma/DOM): marca a aba
// com o badge "REC?" sempre que ela está numa URL de reunião suportada — sem
// depender de raspar o DOM do Meet (que muda e é localizado).
function refreshBadge(tabId: number, url: string | undefined): void {
  updateMeetingBadge(chrome, tabId, url, isSupportedUrl(url ?? ''), getIsRecording())
}
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url || changeInfo.status === 'complete') refreshBadge(tabId, tab.url)
})
chrome.tabs.onActivated.addListener(({ tabId }) => {
  chrome.tabs.get(tabId).then((tab) => refreshBadge(tabId, tab.url)).catch(() => { /* aba sumiu */ })
})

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
