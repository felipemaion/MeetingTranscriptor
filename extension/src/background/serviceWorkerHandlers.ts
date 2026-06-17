import { buildReviewUrl } from './reviewPage'
import { showMeetingBadge, clearBadge } from './badgeController'

const OFFSCREEN_URL = 'src/offscreen/offscreen.html'

export function createHandlers(
  cr: typeof chrome,
  isMeetingUrl: (url: string) => boolean = () => false,
) {
  let currentRecordingTabId: number | null = null
  // `tied` = a gravação está atrelada a uma aba de reunião suportada. Se NÃO
  // estiver (ex.: gravação só do microfone numa aba qualquer, como WhatsApp), o
  // auto-stop por eventos de aba é desligado — só para no STOP manual.
  let currentMeetingTied = false
  const STORAGE_KEY = 'recordingState'

  // O service worker do MV3 é efêmero (morre após ~30 s ocioso). Persistimos o
  // estado em chrome.storage.session para que, quando o SW reinicia (ex.:
  // acordado por um evento de aba), o auto-stop/save ainda funcione — sem isso a
  // gravação fica órfã e se perde.
  function setRecordingState(id: number | null, tied: boolean): void {
    currentRecordingTabId = id
    currentMeetingTied = tied
    try { cr.storage?.session?.set?.({ [STORAGE_KEY]: { tab: id, tied } }) } catch { /* storage indisponível */ }
  }

  async function getRecordingState(): Promise<{ tab: number | null; tied: boolean }> {
    if (currentRecordingTabId != null) return { tab: currentRecordingTabId, tied: currentMeetingTied }
    try {
      const r = await cr.storage?.session?.get?.(STORAGE_KEY)
      const s = r?.[STORAGE_KEY] as { tab?: unknown; tied?: unknown } | undefined
      if (s && typeof s.tab === 'number') return { tab: s.tab, tied: !!s.tied }
    } catch { /* storage indisponível */ }
    return { tab: null, tied: false }
  }

  // Repõe o estado em memória a partir do storage (chamado ao subir o SW).
  async function restoreState(): Promise<void> {
    const s = await getRecordingState()
    if (s.tab != null) { currentRecordingTabId = s.tab; currentMeetingTied = s.tied }
  }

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

  // Fecha o offscreen se existir: destrói o documento e LIBERA qualquer captura
  // de aba pendente (sessão órfã que não parou). Sem isso, getMediaStreamId
  // falha com "Cannot capture a tab with an active stream".
  async function closeExistingOffscreen(): Promise<void> {
    try {
      const contexts = await cr.runtime.getContexts({
        contextTypes: ['OFFSCREEN_DOCUMENT'] as chrome.runtime.ContextType[],
      })
      if (contexts.length > 0) await cr.offscreen.closeDocument()
    } catch { /* nenhum offscreen para fechar */ }
  }

  async function stopActiveRecording(): Promise<void> {
    const { tab } = await getRecordingState()
    if (tab != null) notifyTab(tab, { type: 'STOP_INDICATOR' })
    setRecordingState(null, false)
    clearBadge(cr)
    await sendToOffscreen({ type: 'STOP_CAPTURE' })
  }

  function registerTabListeners(): void {
    // Auto-stop por evento de aba só vale para gravação ATRELADA a uma reunião.
    // Gravação só-microfone (tied=false) só para no STOP manual.
    cr.tabs.onRemoved.addListener(async (tabId) => {
      const { tab, tied } = await getRecordingState()
      if (tied && tabId === tab) await stopActiveRecording()
    })
    cr.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
      const { tab, tied } = await getRecordingState()
      if (!tied || tabId !== tab) return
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
      setRecordingState(tabId, isMeetingUrl(tabUrl))
      clearBadge(cr)
      // Encerra qualquer offscreen anterior ANTES de pedir o streamId: libera
      // captura órfã que estaria segurando a aba ("active stream").
      await closeExistingOffscreen()
      let streamId: string
      try {
        streamId = await cr.tabCapture.getMediaStreamId({ targetTabId: tabId })
      } catch {
        // Ainda segurando? Espera o release propagar e tenta mais uma vez.
        await new Promise((r) => setTimeout(r, 500))
        streamId = await cr.tabCapture.getMediaStreamId({ targetTabId: tabId })
      }
      await ensureOffscreen()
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

    if (msg.type === 'STOP_RECORDING') {
      await stopActiveRecording() // manual: para sempre
      return
    }

    if (msg.type === 'CALL_ENDED') {
      // DOM detectou fim da reunião: só para se a gravação for de reunião
      // (não interrompe uma gravação só-microfone por causa de outra aba).
      const { tied } = await getRecordingState()
      if (tied) await stopActiveRecording()
      return
    }

    if (msg.type === 'RECORDING_SAVED') {
      const url = buildReviewUrl(cr.runtime.id, msg.recId as string)
      cr.tabs.create({ url })
      return
    }
  }

  return {
    handleMessage,
    registerTabListeners,
    restoreState,
    getIsRecording: () => currentRecordingTabId != null,
  }
}
