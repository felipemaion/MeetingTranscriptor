const LEAVE_SELECTORS = [
  '[data-tid="hangup-main-btn"]',
  '[aria-label="Leave"]',
  '[aria-label="Sair"]',
]

const ENDED_TEXT_RE = /you'?ve left the meeting|você saiu da reunião/i

export function isTeamsCallActive(doc: Document): boolean {
  return LEAVE_SELECTORS.some(sel => doc.querySelector(sel) !== null)
}

export function hasTeamsCallEnded(doc: Document): boolean {
  return ENDED_TEXT_RE.test(doc.body?.textContent ?? '')
}
