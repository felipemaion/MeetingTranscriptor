import { sendStartRecording, sendStopRecording, queryRecordingStatus } from './popupController'

const statusEl = document.getElementById('status')!
const btnRecord = document.getElementById('btn-record') as HTMLButtonElement
const btnStop = document.getElementById('btn-stop') as HTMLButtonElement

function render(recording: boolean): void {
  statusEl.textContent = recording ? '🔴 Gravando…' : 'Pronto para gravar'
  btnRecord.style.display = recording ? 'none' : 'block'
  btnStop.style.display = recording ? 'block' : 'none'
}

async function init(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  const { isRecording } = await queryRecordingStatus(chrome)
  render(isRecording)

  btnRecord.addEventListener('click', async () => {
    if (!tab?.id || !tab.url) return
    btnRecord.disabled = true
    try {
      await sendStartRecording(chrome, tab.id, tab.url)
      render(true)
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
}

init().catch(console.error)
