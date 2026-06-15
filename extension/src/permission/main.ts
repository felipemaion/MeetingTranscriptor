// Página dedicada para conceder a permissão de microfone. Roda numa ABA (não
// fecha ao perder foco, como o popup), então o prompt do Chrome completa. A
// permissão vale para a origem da extensão, então o documento offscreen passa
// a capturar o microfone depois.
const statusEl = document.getElementById('status')!
const btn = document.getElementById('btn') as HTMLButtonElement

async function request(): Promise<void> {
  statusEl.className = ''
  statusEl.textContent = 'Pedindo permissão…'
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    stream.getTracks().forEach((t) => t.stop())
    statusEl.className = 'ok'
    statusEl.textContent = '✓ Microfone permitido! Pode fechar esta aba e gravar a reunião.'
    btn.style.display = 'none'
  } catch (err) {
    const e = err as DOMException
    statusEl.className = 'err'
    statusEl.textContent =
      `Não foi possível (${e.name}). Clique no ícone de câmera/cadeado na barra de ` +
      `endereço, permita o microfone e tente novamente.`
  }
}

btn.addEventListener('click', request)
request()
