import { describe, it, expect, vi } from 'vitest'
import { sendStartRecording, sendStopRecording, openMeetingsPage } from '../src/popup/popupController'

function makeMockChrome(sendMessage = vi.fn().mockResolvedValue(undefined)) {
  return { runtime: { sendMessage } } as unknown as typeof chrome
}

describe('popupController', () => {
  it('sendStartRecording envia START_RECORDING com tabId e tabUrl', async () => {
    const sendMessage = vi.fn().mockResolvedValue(undefined)
    await sendStartRecording(makeMockChrome(sendMessage), 42, 'https://meet.google.com/abc')
    expect(sendMessage).toHaveBeenCalledWith({
      type: 'START_RECORDING',
      tabId: 42,
      tabUrl: 'https://meet.google.com/abc',
    })
  })

  it('sendStopRecording envia STOP_RECORDING', async () => {
    const sendMessage = vi.fn().mockResolvedValue(undefined)
    await sendStopRecording(makeMockChrome(sendMessage))
    expect(sendMessage).toHaveBeenCalledWith({ type: 'STOP_RECORDING' })
  })

  it('openMeetingsPage abre a página de revisão numa aba nova', () => {
    const create = vi.fn()
    const getURL = vi.fn((p: string) => `chrome-extension://id/${p}`)
    const cr = { tabs: { create }, runtime: { getURL } } as unknown as typeof chrome
    openMeetingsPage(cr)
    expect(getURL).toHaveBeenCalledWith('src/review/index.html')
    expect(create).toHaveBeenCalledWith({ url: 'chrome-extension://id/src/review/index.html' })
  })
})
