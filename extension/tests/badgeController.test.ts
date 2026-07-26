import { describe, it, expect, vi } from 'vitest'
import { showMeetingBadge, clearBadge, updateMeetingBadge } from '../src/background/badgeController'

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

describe('aba já fechada (chrome.action.* rejeita "No tab with id")', () => {
  // chrome.action.* com tabId devolve promise que REJEITA se a aba fechou entre
  // o evento e a chamada. Sem catch, vira "Uncaught (in promise)" no SW.
  function mockActionPromises() {
    const catches: Array<ReturnType<typeof vi.fn>> = []
    const call = () => {
      const c = vi.fn()
      catches.push(c)
      return { catch: c }
    }
    return {
      cr: { action: { setBadgeText: vi.fn(call), setBadgeBackgroundColor: vi.fn(call), setTitle: vi.fn(call) } },
      catches,
    }
  }

  it('showMeetingBadge trata a rejeição de todas as chamadas', () => {
    const { cr, catches } = mockActionPromises()
    showMeetingBadge(cr as unknown as typeof chrome, 7)
    expect(catches).toHaveLength(3)
    catches.forEach((c) => expect(c).toHaveBeenCalled())
  })

  it('clearBadge trata a rejeição de todas as chamadas', () => {
    const { cr, catches } = mockActionPromises()
    clearBadge(cr as unknown as typeof chrome, 7)
    expect(catches).toHaveLength(2)
    catches.forEach((c) => expect(c).toHaveBeenCalled())
  })
})

describe('updateMeetingBadge (detecção por URL)', () => {
  it('mostra REC? na aba quando é URL de reunião e não está gravando', () => {
    const cr = mockAction()
    updateMeetingBadge(cr as unknown as typeof chrome, 7, 'https://meet.google.com/abc-defg-hij', true, false)
    expect(cr.action.setBadgeText).toHaveBeenCalledWith({ text: 'REC?', tabId: 7 })
  })

  it('limpa o badge da aba quando não é reunião', () => {
    const cr = mockAction()
    updateMeetingBadge(cr as unknown as typeof chrome, 7, 'https://google.com', false, false)
    expect(cr.action.setBadgeText).toHaveBeenCalledWith({ text: '', tabId: 7 })
  })

  it('não mexe no badge enquanto grava', () => {
    const cr = mockAction()
    updateMeetingBadge(cr as unknown as typeof chrome, 7, 'https://meet.google.com/abc-defg-hij', true, true)
    expect(cr.action.setBadgeText).not.toHaveBeenCalled()
  })
})
