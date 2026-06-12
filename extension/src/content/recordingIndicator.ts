export const INDICATOR_ID = 'mtt-recording-indicator'

export function createIndicator(): void {
  if (document.getElementById(INDICATOR_ID)) return

  const el = document.createElement('div')
  el.id = INDICATOR_ID
  el.setAttribute('role', 'status')
  el.setAttribute('aria-label', 'Gravando reunião')
  el.style.cssText = [
    'position:fixed', 'top:12px', 'left:50%', 'transform:translateX(-50%)',
    'z-index:2147483647', 'background:rgba(220,38,38,0.9)', 'color:#fff',
    'font:bold 13px/1 system-ui,sans-serif', 'padding:6px 14px',
    'border-radius:99px', 'pointer-events:none', 'user-select:none',
  ].join(';')
  el.textContent = '⏺ Gravando'

  document.body.appendChild(el)
}

export function removeIndicator(): void {
  document.getElementById(INDICATOR_ID)?.remove()
}
