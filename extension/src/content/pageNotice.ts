// Avisos na página da reunião: o banner "reunião detectada" (o Chrome exige um
// clique na extensão para gravar a aba — não dá para auto-iniciar) e o toast
// transitório confirmando que a gravação começou.

export const PROMPT_ID = 'mtt-meeting-prompt'
export const TOAST_ID = 'mtt-started-toast'

const BASE_STYLE = [
  'position:fixed', 'top:12px', 'left:50%', 'transform:translateX(-50%)',
  'z-index:2147483647', 'color:#fff',
  'font:600 13px/1.3 system-ui,sans-serif', 'padding:8px 14px',
  'border-radius:10px', 'box-shadow:0 2px 10px rgba(0,0,0,0.25)',
  'display:flex', 'align-items:center', 'gap:10px',
]

/** Banner pedindo o clique na extensão (fica até o usuário fechar ou gravar). */
export function showMeetingPrompt(onDismiss?: () => void): void {
  if (document.getElementById(PROMPT_ID)) return

  const el = document.createElement('div')
  el.id = PROMPT_ID
  el.setAttribute('role', 'status')
  el.style.cssText = [...BASE_STYLE, 'background:#2563eb'].join(';')

  const text = document.createElement('span')
  text.textContent = '🎙️ Reunião detectada — clique no ícone da extensão para gravar'
  el.appendChild(text)

  const close = document.createElement('button')
  close.textContent = '✕'
  close.setAttribute('aria-label', 'Dispensar aviso')
  close.style.cssText = [
    'background:transparent', 'border:none', 'color:#fff', 'cursor:pointer',
    'font:600 13px system-ui', 'padding:0 2px',
  ].join(';')
  close.addEventListener('click', () => { removeMeetingPrompt(); onDismiss?.() })
  el.appendChild(close)

  document.body.appendChild(el)
}

export function removeMeetingPrompt(): void {
  document.getElementById(PROMPT_ID)?.remove()
}

/** Toast verde "Gravação iniciada" que some sozinho após `ms`. */
export function showStartedToast(ms = 4000): void {
  document.getElementById(TOAST_ID)?.remove()

  const el = document.createElement('div')
  el.id = TOAST_ID
  el.setAttribute('role', 'status')
  el.style.cssText = [...BASE_STYLE, 'background:#16a34a', 'transition:opacity 0.4s'].join(';')
  el.textContent = '🔴 Gravação iniciada'
  document.body.appendChild(el)

  setTimeout(() => { el.style.opacity = '0' }, Math.max(0, ms - 400))
  setTimeout(() => el.remove(), ms)
}
