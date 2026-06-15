import { getCallDetectors } from './platformDetect'
import { createIndicator, removeIndicator } from './recordingIndicator'
import { showMeetingPrompt, removeMeetingPrompt, showStartedToast } from './pageNotice'
import { isSupportedMeetingUrl } from '../shared/meetingUrl'

const POLL_INTERVAL_MS = 2000
const { isActive, hasEnded } = getCallDetectors(location.hostname)

let callActive = false
let recording = false
let promptDismissed = false
let lastUrl = ''

function updatePrompt(url: string): void {
  // Nova navegação (Meet/Teams/Zoom são SPAs) reabilita o banner.
  if (url !== lastUrl) {
    lastUrl = url
    promptDismissed = false
  }
  // Banner por URL: robusto, independe do DOM/idioma. Não mostra durante a
  // gravação nem se o usuário já fechou o aviso nesta sala.
  if (isSupportedMeetingUrl(url) && !recording && !promptDismissed) {
    showMeetingPrompt(() => { promptDismissed = true })
  } else if (!isSupportedMeetingUrl(url)) {
    removeMeetingPrompt()
  }
}

function poll() {
  updatePrompt(location.href)

  // Detecção por DOM: dispara CALL_STARTED/CALL_ENDED (badge e auto-stop ao
  // sair da call). É complementar — o banner não depende dela.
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
  if (msg.type === 'START_INDICATOR') {
    recording = true
    removeMeetingPrompt()
    createIndicator()
    showStartedToast()
  }
  if (msg.type === 'STOP_INDICATOR') {
    recording = false
    removeIndicator()
  }
})

setInterval(poll, POLL_INTERVAL_MS)
poll()
