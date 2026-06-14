import { getCallDetectors } from './platformDetect'
import { createIndicator, removeIndicator } from './recordingIndicator'

const POLL_INTERVAL_MS = 2000
const { isActive, hasEnded } = getCallDetectors(location.hostname)

let callActive = false

function poll() {
  const active = isActive(document)
  const ended = hasEnded(document)

  if (!callActive && active) {
    callActive = true
    chrome.runtime.sendMessage({ type: 'CALL_STARTED', url: location.href })
  } else if (callActive && (ended || !active)) {
    callActive = false
    chrome.runtime.sendMessage({ type: 'CALL_ENDED', url: location.href })
  }
}

// Responde às instruções do service worker para o indicador visual
chrome.runtime.onMessage.addListener((msg: { type: string }) => {
  if (msg.type === 'START_INDICATOR') createIndicator()
  if (msg.type === 'STOP_INDICATOR') removeIndicator()
})

setInterval(poll, POLL_INTERVAL_MS)
poll()
