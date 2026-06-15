import { buildReviewUrl } from './reviewPage'

const OFFSCREEN_URL = 'src/offscreen/offscreen.html'

export function createHandlers(cr: typeof chrome) {
  let currentRecordingTabId: number | null = null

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

  async function handleMessage(msg: Record<string, unknown>, sendResponse?: (r: unknown) => void): Promise<void> {
    if (msg.type === 'GET_STATUS') {
      sendResponse?.({ isRecording: currentRecordingTabId != null })
      return
    }

    if (msg.type === 'START_RECORDING') {
      const tabId = msg.tabId as number
      const tabUrl = msg.tabUrl as string
      currentRecordingTabId = tabId
      await ensureOffscreen()
      const streamId = await cr.tabCapture.getMediaStreamId({ targetTabId: tabId })
      await cr.runtime.sendMessage({
        type: 'START_CAPTURE',
        streamId,
        recId: crypto.randomUUID(),
        tabUrl,
        startedAt: Date.now(),
      })
      cr.tabs.sendMessage(tabId, { type: 'START_INDICATOR' })
      return
    }

    if (msg.type === 'STOP_RECORDING' || msg.type === 'CALL_ENDED') {
      if (currentRecordingTabId != null) {
        cr.tabs.sendMessage(currentRecordingTabId, { type: 'STOP_INDICATOR' })
      }
      currentRecordingTabId = null
      await cr.runtime.sendMessage({ type: 'STOP_CAPTURE' })
      return
    }

    if (msg.type === 'RECORDING_SAVED') {
      const url = buildReviewUrl(cr.runtime.id, msg.recId as string)
      cr.tabs.create({ url })
      return
    }
  }

  return { handleMessage, getIsRecording: () => currentRecordingTabId != null }
}
