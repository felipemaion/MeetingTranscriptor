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
    },
    runtime: {
      id: 'ext-id-123',
      sendMessage: vi.fn().mockResolvedValue(undefined),
      getContexts: vi.fn().mockResolvedValue([]),
    },
    tabs: {
      sendMessage: vi.fn(),
      create: vi.fn(),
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
})
