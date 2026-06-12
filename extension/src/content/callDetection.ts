// Seletores baseados nos atributos DOM que o Google Meet usa para o estado da call.
// O Meet não tem IDs estáveis, mas aria-label e data-* são mais estáveis que classes.

const LEAVE_BUTTON_SELECTORS = [
  '[aria-label="Encerrar chamada"]',
  '[aria-label="Leave call"]',
  '[data-leave-call-button]',
]

const ENDED_SELECTORS = [
  '[data-call-ended="true"]',
]

const ENDED_TEXT_RE = /você saiu da reunião|you left the meeting/i

export function isCallActive(doc: Document): boolean {
  return LEAVE_BUTTON_SELECTORS.some(sel => doc.querySelector(sel) !== null)
}

export function hasCallEnded(doc: Document): boolean {
  if (ENDED_SELECTORS.some(sel => doc.querySelector(sel) !== null)) return true
  return ENDED_TEXT_RE.test(doc.body?.textContent ?? '')
}
