import { describe, it, expect, vi } from 'vitest'
import { sendStartRecording, sendStopRecording } from '../src/popup/popupController'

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
})
