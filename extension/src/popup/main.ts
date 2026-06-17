import { sendStartRecording, sendStopRecording, queryRecordingStatus, openMeetingsPage, getMicPermissionState } from './popupController'

const statusEl = document.getElementById('status')!
const btnRecord = document.getElementById('btn-record') as HTMLButtonElement
const btnStop = document.getElementById('btn-stop') as HTMLButtonElement

function render(recording: boolean): void {
  statusEl.textContent = recording ? '🔴 Gravando…' : 'Pronto para gravar'
  btnRecord.style.display = recording ? 'none' : 'block'
  btnStop.style.display = recording ? 'block' : 'none'
}

async function activeTab(): Promise<chrome.tabs.Tab | undefined> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  return tab
}

function init(): void {
  // Renderiza JÁ o estado padrão (mostra "Gravar"); o popup nunca fica preso
  // em "Carregando…" se o service worker demorar ou não responder.
  render(false)

  // Concede a permissão de microfone numa ABA dedicada (o popup fecha ao perder
  // o foco e o prompt acaba "dismissed"). Grant vale para a origem → offscreen
  // passa a capturar o mic.
  const btnMic = document.getElementById('btn-mic') as HTMLButtonElement
  btnMic.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/permission/index.html') })
  })

  // Se o microfone já está autorizado, mostra OK no lugar do botão de permitir.
  getMicPermissionState()
    .then((state) => {
      if (state === 'granted') {
        btnMic.textContent = '✅ Microfone autorizado'
        btnMic.disabled = true
      }
    })
    .catch(() => { /* mantém o botão "Permitir microfone" */ })

  const linkMeetings = document.getElementById('link-meetings') as HTMLAnchorElement
  linkMeetings.addEventListener('click', (e) => {
    e.preventDefault()
    openMeetingsPage(chrome)
  })

  const linkSettings = document.getElementById('link-settings') as HTMLAnchorElement
  linkSettings.addEventListener('click', (e) => {
    e.preventDefault()
    chrome.tabs.create({ url: chrome.runtime.getURL('src/settings/index.html') })
  })

  btnRecord.addEventListener('click', async () => {
    const tab = await activeTab()
    if (!tab?.id || !tab.url) return
    btnRecord.disabled = true
    try {
      await sendStartRecording(chrome, tab.id, tab.url)
      render(true)
    } catch (e) {
      statusEl.textContent = `Erro ao iniciar: ${(e as Error).message}`
    } finally {
      btnRecord.disabled = false
    }
  })

  btnStop.addEventListener('click', async () => {
    btnStop.disabled = true
    try {
      await sendStopRecording(chrome)
      render(false)
    } finally {
      btnStop.disabled = false
    }
  })

  // Sincroniza com o estado real do SW, sem bloquear a renderização inicial.
  queryRecordingStatus(chrome)
    .then((res) => render(!!res?.isRecording))
    .catch(() => { /* mantém o padrão "Pronto para gravar" */ })
}

init()
