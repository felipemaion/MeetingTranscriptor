import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  showMeetingPrompt, removeMeetingPrompt, showStartedToast, PROMPT_ID, TOAST_ID,
} from '../src/content/pageNotice'

describe('pageNotice', () => {
  beforeEach(() => { document.body.innerHTML = '' })
  afterEach(() => { document.body.innerHTML = ''; vi.useRealTimers() })

  it('mostra o banner de reunião detectada', () => {
    showMeetingPrompt()
    const el = document.getElementById(PROMPT_ID)
    expect(el).not.toBeNull()
    expect(el?.textContent).toMatch(/reunião detectada/i)
  })

  it('não duplica o banner', () => {
    showMeetingPrompt()
    showMeetingPrompt()
    expect(document.querySelectorAll(`#${PROMPT_ID}`).length).toBe(1)
  })

  it('o botão de fechar remove o banner e chama onDismiss', () => {
    const onDismiss = vi.fn()
    showMeetingPrompt(onDismiss)
    const close = document.querySelector(`#${PROMPT_ID} button`) as HTMLButtonElement
    close.click()
    expect(document.getElementById(PROMPT_ID)).toBeNull()
    expect(onDismiss).toHaveBeenCalled()
  })

  it('removeMeetingPrompt não lança se não existe', () => {
    expect(() => removeMeetingPrompt()).not.toThrow()
  })

  it('o toast aparece e some após o tempo', () => {
    vi.useFakeTimers()
    showStartedToast(4000)
    expect(document.getElementById(TOAST_ID)).not.toBeNull()
    vi.advanceTimersByTime(4000)
    expect(document.getElementById(TOAST_ID)).toBeNull()
  })
})
