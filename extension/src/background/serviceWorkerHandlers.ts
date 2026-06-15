import { buildReviewUrl } from './reviewPage'
import { showMeetingBadge, clearBadge } from './badgeController'

const OFFSCREEN_URL = 'src/offscreen/offscreen.html'

export function createHandlers(
  cr: typeof chrome,
  isMeetingUrl: (url: string) => boolean = () => false,
) {
  let currentRecordingTabId: number | null = null

  // Envia ao content script sem estourar se ele não estiver presente naquela
  // aba ("Receiving end does not exist"). O indicador é cosmético e não-crítico.
  function notifyTab(tabId: number, message: unknown): void {
    Promise.resolve(cr.tabs.sendMessage(tabId, message)).catch(() => { /* sem content script na aba */ })
  }

  // Envia ao offscreen com retry: logo após createDocument o listener do
  // offscreen pode não estar pronto ("Receiving end does not exist").
  async function sendToOffscreen(message: unknown, attempts = 25, delayMs = 100): Promise<void> {
    for (let i = 0; i < attempts; i++) {
      try {
        await cr.runtime.sendMessage(message)
        return
      } catch (err) {
        if (!String(err).includes('Receiving end does not exist')) throw err
        await new Promise((r) => setTimeout(r, delayMs))
      }
    }
    throw new Error('offscreen não respondeu (timeout)')
  }

  async function ensureOffscreen(): Promise<void> {
    // A API correta para listar documentos offscreen é runtime.getContexts
    // (Chrome 116+) — NÃO existe chrome.offscreen.getContexts.
    const contexts = await cr.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT'] as chrome.runtime.ContextType[],
    })
    if (contexts.length === 0) {
      await cr.offscreen.createDocument({
        url: OFFSCREEN_URL,
        reasons: [cr.offscreen.Reason.USER_MEDIA],
        justification: 'Captura de áudio da reunião',
      })
    }
  }

  async function stopActiveRecording(): Promise<void> {
    if (currentRecordingTabId != null) {
      notifyTab(currentRecordingTabId, { type: 'STOP_INDICATOR' })
    }
    currentRecordingTabId = null
    clearBadge(cr)
    await sendToOffscreen({ type: 'STOP_CAPTURE' })
  }

  function registerTabListeners(): void {
    cr.tabs.onRemoved.addListener(async (tabId) => {
      if (tabId === currentRecordingTabId) {
        await stopActiveRecording()
      }
    })
    cr.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
      if (tabId !== currentRecordingTabId) return
      if (changeInfo.url !== undefined && !isMeetingUrl(changeInfo.url)) {
        await stopActiveRecording()
      }
    })
  }

  async function handleMessage(msg: Record<string, unknown>, sendResponse?: (r: unknown) => void): Promise<void> {
    if (msg.type === 'GET_STATUS') {
      sendResponse?.({ isRecording: currentRecordingTabId != null })
      return
    }

    if (msg.type === 'CALL_STARTED') {
      if (currentRecordingTabId == null) {
        showMeetingBadge(cr)
      }
      return
    }

    if (msg.type === 'START_RECORDING') {
      const tabId = msg.tabId as number
      const tabUrl = msg.tabUrl as string
      currentRecordingTabId = tabId
      clearBadge(cr)
      await ensureOffscreen()
      const streamId = await cr.tabCapture.getMediaStreamId({ targetTabId: tabId })
      await sendToOffscreen({
        type: 'START_CAPTURE',
        streamId,
        recId: crypto.randomUUID(),
        tabUrl,
        startedAt: Date.now(),
      })
      notifyTab(tabId, { type: 'START_INDICATOR' })
      return
    }

    if (msg.type === 'STOP_RECORDING' || msg.type === 'CALL_ENDED') {
      await stopActiveRecording()
      return
    }

    if (msg.type === 'RECORDING_SAVED') {
      const url = buildReviewUrl(cr.runtime.id, msg.recId as string)
      cr.tabs.create({ url })
      return
    }
  }

  return { handleMessage, registerTabListeners, getIsRecording: () => currentRecordingTabId != null }
}
