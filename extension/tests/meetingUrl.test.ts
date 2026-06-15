import { describe, it, expect } from 'vitest'
import { isSupportedMeetingUrl } from '../src/shared/meetingUrl'

describe('isSupportedMeetingUrl', () => {
  it('reconhece sala do Meet', () => {
    expect(isSupportedMeetingUrl('https://meet.google.com/abc-defg-hij')).toBe(true)
  })
  it('reconhece Teams e Zoom', () => {
    expect(isSupportedMeetingUrl('https://teams.live.com/meet/123456789')).toBe(true)
    expect(isSupportedMeetingUrl('https://us02web.zoom.us/wc/123456789/join')).toBe(true)
  })
  it('ignora a landing do Meet e URLs fora de reunião', () => {
    expect(isSupportedMeetingUrl('https://meet.google.com/')).toBe(false)
    expect(isSupportedMeetingUrl('https://google.com')).toBe(false)
    expect(isSupportedMeetingUrl('lixo')).toBe(false)
  })
})
