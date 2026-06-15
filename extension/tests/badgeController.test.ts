import { describe, it, expect, vi } from 'vitest'
import { showMeetingBadge, clearBadge } from '../src/background/badgeController'

function mockAction() {
  return {
    action: {
      setBadgeText: vi.fn(),
      setBadgeBackgroundColor: vi.fn(),
      setTitle: vi.fn(),
    },
  }
}

describe('showMeetingBadge', () => {
  it('define badge REC? com cor laranja', () => {
    const cr = mockAction()
    showMeetingBadge(cr as unknown as typeof chrome)

    expect(cr.action.setBadgeText).toHaveBeenCalledWith({ text: 'REC?' })
    expect(cr.action.setBadgeBackgroundColor).toHaveBeenCalledWith({ color: '#FF9800' })
  })

  it('define title "Clique para gravar"', () => {
    const cr = mockAction()
    showMeetingBadge(cr as unknown as typeof chrome)

    expect(cr.action.setTitle).toHaveBeenCalledWith({ title: 'Clique para gravar' })
  })
})

describe('clearBadge', () => {
  it('apaga o texto do badge', () => {
    const cr = mockAction()
    clearBadge(cr as unknown as typeof chrome)

    expect(cr.action.setBadgeText).toHaveBeenCalledWith({ text: '' })
  })

  it('restaura o title padrão', () => {
    const cr = mockAction()
    clearBadge(cr as unknown as typeof chrome)

    expect(cr.action.setTitle).toHaveBeenCalledWith({ title: 'MeetingTranscriptor' })
  })
})
