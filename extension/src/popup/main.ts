import { sendStartRecording, sendStopRecording, queryRecordingStatus } from './popupController'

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
