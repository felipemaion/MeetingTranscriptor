import { isCallActive, hasCallEnded } from './callDetection'

const POLL_INTERVAL_MS = 2000

let callActive = false

function poll() {
  const active = isCallActive(document)
  const ended = hasCallEnded(document)

  if (!callActive && active) {
    callActive = true
    chrome.runtime.sendMessage({ type: 'CALL_STARTED', url: location.href })
  } else if (callActive && (ended || !active)) {
    callActive = false
    chrome.runtime.sendMessage({ type: 'CALL_ENDED', url: location.href })
  }
}

setInterval(poll, POLL_INTERVAL_MS)
poll()
