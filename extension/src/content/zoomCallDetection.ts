const LEAVE_SELECTORS = [
  '[aria-label="Leave"]',
  '[class*="footer-button__leave"]',
  '[data-testid="leave-btn"]',
]

const ENDED_TEXT_RE = /this meeting has been ended by the host|you have left the meeting/i

export function isZoomCallActive(doc: Document): boolean {
  return LEAVE_SELECTORS.some(sel => doc.querySelector(sel) !== null)
}

export function hasZoomCallEnded(doc: Document): boolean {
  return ENDED_TEXT_RE.test(doc.body?.textContent ?? '')
}
