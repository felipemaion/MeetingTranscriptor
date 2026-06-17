import { describe, it, expect, vi } from 'vitest'
import { createHandlers } from '../src/background/serviceWorkerHandlers'

function makeMockChrome() {
  return {
    tabCapture: {
      getMediaStreamId: vi.fn().mockResolvedValue('stream-abc'),
    },
    offscreen: {
      Reason: { USER_MEDIA: 'USER_MEDIA' },
      createDocument: vi.fn().mockResolvedValue(undefined),
      closeDocument: vi.fn().mockResolvedValue(undefined),
    },
    runtime: {
      id: 'ext-id-123',
      sendMessage: vi.fn().mockResolvedValue(undefined),
      getContexts: vi.fn().mockResolvedValue([]),
    },
    tabs: {
      sendMessage: vi.fn(),
      create: vi.fn(),
      onRemoved: { addListener: vi.fn() },
      onUpdated: { addListener: vi.fn() },
    },
    action: {
      setBadgeText: vi.fn(),
      setBadgeBackgroundColor: vi.fn(),
      setTitle: vi.fn(),
    },
  }
}

describe('createHandlers', () => {
  it('START_RECORDING obtém streamId e envia START_CAPTURE ao offscreen', async () => {
    const cr = makeMockChrome()
    const { handleMessage } = createHandlers(cr as unknown as typeof chrome)

    await handleMessage({ type: 'START_RECORDING', tabId: 42, tabUrl: 'https://meet.google.com/abc' })

    expect(cr.tabCapture.getMediaStreamId).toHaveBeenCalledWith({ targetTabId: 42 })
    expect(cr.runtime.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'START_CAPTURE', streamId: 'stream-abc', tabUrl: 'https://meet.google.com/abc' }),
    )
  })

  it('START_RECORDING envia START_INDICATOR ao content script', async () => {
    const cr = makeMockChrome()
    const { handleMessage } = createHandlers(cr as unknown as typeof chrome)

    await handleMessage({ type: 'START_RECORDING', tabId: 42, tabUrl: 'https://meet.google.com/abc' })

    expect(cr.tabs.sendMessage).toHaveBeenCalledWith(42, { type: 'START_INDICATOR' })
  })

  it('STOP_RECORDING envia STOP_CAPTURE e STOP_INDICATOR ao tab gravado', async () => {
    const cr = makeMockChrome()
    const { handleMessage } = createHandlers(cr as unknown as typeof chrome)

    await handleMessage({ type: 'START_RECORDING', tabId: 42, tabUrl: 'https://meet.google.com/abc' })
    cr.runtime.sendMessage.mockClear()

    await handleMessage({ type: 'STOP_RECORDING' })

    expect(cr.runtime.sendMessage).toHaveBeenCalledWith({ type: 'STOP_CAPTURE' })
    expect(cr.tabs.sendMessage).toHaveBeenCalledWith(42, { type: 'STOP_INDICATOR' })
  })

  it('RECORDING_SAVED abre a página de review com o recId correto', async () => {
    const cr = makeMockChrome()
    const { handleMessage } = createHandlers(cr as unknown as typeof chrome)

    await handleMessage({ type: 'RECORDING_SAVED', recId: 'rec-456' })

    expect(cr.tabs.create).toHaveBeenCalledWith({
      url: expect.stringContaining('rec=rec-456'),
    })
  })

  it('GET_STATUS responde com isRecording=false quando inativo', () => {
    const cr = makeMockChrome()
    const { handleMessage } = createHandlers(cr as unknown as typeof chrome)

    const sendResponse = vi.fn()
    handleMessage({ type: 'GET_STATUS' }, sendResponse)

    expect(sendResponse).toHaveBeenCalledWith({ isRecording: false })
  })

  it('GET_STATUS responde com isRecording=true após START_RECORDING', async () => {
    const cr = makeMockChrome()
    const { handleMessage } = createHandlers(cr as unknown as typeof chrome)

    await handleMessage({ type: 'START_RECORDING', tabId: 42, tabUrl: 'https://meet.google.com/abc' })
    const sendResponse = vi.fn()
    handleMessage({ type: 'GET_STATUS' }, sendResponse)

    expect(sendResponse).toHaveBeenCalledWith({ isRecording: true })
  })

  it('START_RECORDING fecha um offscreen anterior antes de capturar', async () => {
    const cr = makeMockChrome()
    cr.runtime.getContexts.mockResolvedValue([{ contextType: 'OFFSCREEN_DOCUMENT' }])
    const { handleMessage } = createHandlers(cr as unknown as typeof chrome)

    await handleMessage({ type: 'START_RECORDING', tabId: 42, tabUrl: 'https://meet.google.com/abc' })

    expect(cr.offscreen.closeDocument).toHaveBeenCalled()
  })

  it('START_RECORDING se recupera de "active stream" (tenta de novo)', async () => {
    vi.useFakeTimers()
    const cr = makeMockChrome()
    cr.tabCapture.getMediaStreamId
      .mockRejectedValueOnce(new Error('Cannot capture a tab with an active stream'))
      .mockResolvedValueOnce('stream-xyz')
    const { handleMessage } = createHandlers(cr as unknown as typeof chrome)

    const p = handleMessage({ type: 'START_RECORDING', tabId: 42, tabUrl: 'https://meet.google.com/abc' })
    await vi.runAllTimersAsync()
    await p

    expect(cr.runtime.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'START_CAPTURE', streamId: 'stream-xyz' }),
    )
    vi.useRealTimers()
  })

  it('START_RECORDING limpa o badge', async () => {
    const cr = makeMockChrome()
    const { handleMessage } = createHandlers(cr as unknown as typeof chrome)

    await handleMessage({ type: 'START_RECORDING', tabId: 42, tabUrl: 'https://meet.google.com/abc' })

    expect(cr.action.setBadgeText).toHaveBeenCalledWith({ text: '' })
  })

  it('STOP_RECORDING limpa o badge', async () => {
    const cr = makeMockChrome()
    const { handleMessage } = createHandlers(cr as unknown as typeof chrome)

    await handleMessage({ type: 'START_RECORDING', tabId: 42, tabUrl: 'https://meet.google.com/abc' })
    cr.action.setBadgeText.mockClear()

    await handleMessage({ type: 'STOP_RECORDING' })

    expect(cr.action.setBadgeText).toHaveBeenCalledWith({ text: '' })
  })

  it('CALL_STARTED sem gravação ativa exibe badge REC?', async () => {
    const cr = makeMockChrome()
    const { handleMessage } = createHandlers(cr as unknown as typeof chrome)

    await handleMessage({ type: 'CALL_STARTED', url: 'https://meet.google.com/abc' })

    expect(cr.action.setBadgeText).toHaveBeenCalledWith({ text: 'REC?' })
    expect(cr.action.setTitle).toHaveBeenCalledWith({ title: 'Clique para gravar' })
  })

  it('CALL_STARTED com gravação ativa não exibe badge', async () => {
    const cr = makeMockChrome()
    const { handleMessage } = createHandlers(cr as unknown as typeof chrome)

    await handleMessage({ type: 'START_RECORDING', tabId: 42, tabUrl: 'https://meet.google.com/abc' })
    cr.action.setBadgeText.mockClear()

    await handleMessage({ type: 'CALL_STARTED', url: 'https://meet.google.com/abc' })

    expect(cr.action.setBadgeText).not.toHaveBeenCalledWith({ text: 'REC?' })
  })
})

describe('registerTabListeners', () => {
  function makeChromeCaptureListeners() {
    const onRemovedListeners: Array<(tabId: number) => Promise<void>> = []
    const onUpdatedListeners: Array<(tabId: number, changeInfo: { url?: string }) => Promise<void>> = []
    const cr = {
      ...makeMockChrome(),
      tabs: {
        sendMessage: vi.fn(),
        create: vi.fn(),
        onRemoved: { addListener: vi.fn((cb: (tabId: number) => Promise<void>) => onRemovedListeners.push(cb)) },
        onUpdated: { addListener: vi.fn((cb: (tabId: number, changeInfo: { url?: string }) => Promise<void>) => onUpdatedListeners.push(cb)) },
      },
      action: {
        setBadgeText: vi.fn(),
        setBadgeBackgroundColor: vi.fn(),
        setTitle: vi.fn(),
      },
    }
    return { cr, onRemovedListeners, onUpdatedListeners }
  }

  const isMeetingUrl = (url: string) => url.startsWith('https://meet.google.com/')

  it('registra listeners em onRemoved e onUpdated', () => {
    const { cr } = makeChromeCaptureListeners()
    const { registerTabListeners } = createHandlers(cr as unknown as typeof chrome, isMeetingUrl)

    registerTabListeners()

    expect(cr.tabs.onRemoved.addListener).toHaveBeenCalledTimes(1)
    expect(cr.tabs.onUpdated.addListener).toHaveBeenCalledTimes(1)
  })

  it('ao fechar a aba gravada, para a gravação', async () => {
    const { cr, onRemovedListeners } = makeChromeCaptureListeners()
    const { handleMessage, registerTabListeners } = createHandlers(cr as unknown as typeof chrome, isMeetingUrl)

    registerTabListeners()
    await handleMessage({ type: 'START_RECORDING', tabId: 42, tabUrl: 'https://meet.google.com/abc' })
    cr.runtime.sendMessage.mockClear()

    await onRemovedListeners[0](42)

    expect(cr.runtime.sendMessage).toHaveBeenCalledWith({ type: 'STOP_CAPTURE' })
    expect(cr.tabs.sendMessage).toHaveBeenCalledWith(42, { type: 'STOP_INDICATOR' })
  })

  it('ao fechar aba diferente, não para a gravação', async () => {
    const { cr, onRemovedListeners } = makeChromeCaptureListeners()
    const { handleMessage, registerTabListeners } = createHandlers(cr as unknown as typeof chrome, isMeetingUrl)

    registerTabListeners()
    await handleMessage({ type: 'START_RECORDING', tabId: 42, tabUrl: 'https://meet.google.com/abc' })
    cr.runtime.sendMessage.mockClear()

    await onRemovedListeners[0](99)

    expect(cr.runtime.sendMessage).not.toHaveBeenCalledWith({ type: 'STOP_CAPTURE' })
  })

  it('ao navegar para URL não-reunião na aba gravada, para a gravação', async () => {
    const { cr, onUpdatedListeners } = makeChromeCaptureListeners()
    const { handleMessage, registerTabListeners } = createHandlers(cr as unknown as typeof chrome, isMeetingUrl)

    registerTabListeners()
    await handleMessage({ type: 'START_RECORDING', tabId: 42, tabUrl: 'https://meet.google.com/abc' })
    cr.runtime.sendMessage.mockClear()

    await onUpdatedListeners[0](42, { url: 'https://google.com' })

    expect(cr.runtime.sendMessage).toHaveBeenCalledWith({ type: 'STOP_CAPTURE' })
  })

  it('ao navegar para outra URL de reunião, não para', async () => {
    const { cr, onUpdatedListeners } = makeChromeCaptureListeners()
    const { handleMessage, registerTabListeners } = createHandlers(cr as unknown as typeof chrome, isMeetingUrl)

    registerTabListeners()
    await handleMessage({ type: 'START_RECORDING', tabId: 42, tabUrl: 'https://meet.google.com/abc' })
    cr.runtime.sendMessage.mockClear()

    await onUpdatedListeners[0](42, { url: 'https://meet.google.com/xyz' })

    expect(cr.runtime.sendMessage).not.toHaveBeenCalledWith({ type: 'STOP_CAPTURE' })
  })

  it('ao atualizar aba diferente, não para', async () => {
    const { cr, onUpdatedListeners } = makeChromeCaptureListeners()
    const { handleMessage, registerTabListeners } = createHandlers(cr as unknown as typeof chrome, isMeetingUrl)

    registerTabListeners()
    await handleMessage({ type: 'START_RECORDING', tabId: 42, tabUrl: 'https://meet.google.com/abc' })
    cr.runtime.sendMessage.mockClear()

    await onUpdatedListeners[0](99, { url: 'https://google.com' })

    expect(cr.runtime.sendMessage).not.toHaveBeenCalledWith({ type: 'STOP_CAPTURE' })
  })

  // Gravação só-microfone (aba não é reunião): não pode parar por evento de aba.
  it('gravação não-reunião NÃO para ao fechar a aba', async () => {
    const { cr, onRemovedListeners } = makeChromeCaptureListeners()
    const { handleMessage, registerTabListeners } = createHandlers(cr as unknown as typeof chrome, isMeetingUrl)

    registerTabListeners()
    await handleMessage({ type: 'START_RECORDING', tabId: 42, tabUrl: 'https://web.whatsapp.com/' })
    cr.runtime.sendMessage.mockClear()

    await onRemovedListeners[0](42)

    expect(cr.runtime.sendMessage).not.toHaveBeenCalledWith({ type: 'STOP_CAPTURE' })
  })

  it('gravação não-reunião NÃO para ao navegar a aba', async () => {
    const { cr, onUpdatedListeners } = makeChromeCaptureListeners()
    const { handleMessage, registerTabListeners } = createHandlers(cr as unknown as typeof chrome, isMeetingUrl)

    registerTabListeners()
    await handleMessage({ type: 'START_RECORDING', tabId: 42, tabUrl: 'https://web.whatsapp.com/' })
    cr.runtime.sendMessage.mockClear()

    await onUpdatedListeners[0](42, { url: 'https://google.com' })

    expect(cr.runtime.sendMessage).not.toHaveBeenCalledWith({ type: 'STOP_CAPTURE' })
  })

  it('gravação não-reunião AINDA para no STOP manual', async () => {
    const { cr } = makeChromeCaptureListeners()
    const { handleMessage } = createHandlers(cr as unknown as typeof chrome, isMeetingUrl)

    await handleMessage({ type: 'START_RECORDING', tabId: 42, tabUrl: 'https://web.whatsapp.com/' })
    cr.runtime.sendMessage.mockClear()

    await handleMessage({ type: 'STOP_RECORDING' })

    expect(cr.runtime.sendMessage).toHaveBeenCalledWith({ type: 'STOP_CAPTURE' })
  })

  // Persistência do estado entre reinícios do service worker (MV3 efêmero).
  it('após reinício do SW, restaura o estado e ainda para a gravação de reunião', async () => {
    const store: Record<string, unknown> = {}
    const storage = {
      session: {
        get: vi.fn(async (k: string) => ({ [k]: store[k] })),
        set: vi.fn(async (obj: Record<string, unknown>) => { Object.assign(store, obj) }),
      },
    }

    // Instância A: inicia a gravação (persiste no storage)
    const a = makeChromeCaptureListeners()
    const crA = { ...a.cr, storage } as unknown as typeof chrome
    const hA = createHandlers(crA, isMeetingUrl)
    await hA.handleMessage({ type: 'START_RECORDING', tabId: 42, tabUrl: 'https://meet.google.com/abc' })

    // Instância B: SW reiniciou (memória zerada), só o storage sobrevive
    const b = makeChromeCaptureListeners()
    const crB = { ...b.cr, storage } as unknown as typeof chrome
    const hB = createHandlers(crB, isMeetingUrl)
    hB.registerTabListeners()
    await hB.restoreState()
    b.cr.runtime.sendMessage.mockClear()

    await b.onRemovedListeners[0](42)

    expect(b.cr.runtime.sendMessage).toHaveBeenCalledWith({ type: 'STOP_CAPTURE' })
  })
})
