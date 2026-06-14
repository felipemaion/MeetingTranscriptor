import { isMeetUrl } from './meetDetection'
import { isTeamsUrl } from './teamsDetection'
import { isZoomUrl } from './zoomDetection'
import { buildReviewUrl } from './reviewPage'

const OFFSCREEN_URL = 'src/offscreen/offscreen.html'

function isSupportedUrl(url: string): boolean {
  return isMeetUrl(url) || isTeamsUrl(url) || isZoomUrl(url)
}

async function ensureOffscreenDocument(): Promise<void> {
  const contexts = await chrome.offscreen.getContexts({})
  if (contexts.length === 0) {
    await chrome.offscreen.createDocument({
      url: OFFSCREEN_URL,
      reasons: [chrome.offscreen.Reason.USER_MEDIA],
      justification: 'Captura de áudio da reunião',
    })
  }
}

// Guarda o id da gravação em andamento por tabId
const activeRecordings = new Map<number, string>()

chrome.runtime.onMessage.addListener((msg, sender) => {
  const tabId = sender.tab?.id
  if (tabId == null) return

  if (msg.type === 'CALL_STARTED' && isSupportedUrl(msg.url)) {
    const recId = crypto.randomUUID()
    activeRecordings.set(tabId, recId)
    chrome.tabs.sendMessage(tabId, { type: 'START_INDICATOR' })
    ensureOffscreenDocument()
  }

  if (msg.type === 'CALL_ENDED') {
    const recId = activeRecordings.get(tabId)
    activeRecordings.delete(tabId)
    chrome.tabs.sendMessage(tabId, { type: 'STOP_INDICATOR' })
    if (recId) {
      const url = buildReviewUrl(chrome.runtime.id, recId)
      chrome.tabs.create({ url })
    }
  }
})
