import { isMeetUrl } from './meetDetection'
import { buildReviewUrl } from './reviewPage'

// Guarda o id da gravação em andamento por tabId
const activeRecordings = new Map<number, string>()

chrome.runtime.onMessage.addListener((msg, sender) => {
  const tabId = sender.tab?.id
  if (tabId == null) return

  if (msg.type === 'CALL_STARTED' && isMeetUrl(msg.url)) {
    const recId = crypto.randomUUID()
    activeRecordings.set(tabId, recId)
    chrome.tabs.sendMessage(tabId, { type: 'START_INDICATOR' })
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
