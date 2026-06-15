export async function sendStartRecording(
  cr: typeof chrome,
  tabId: number,
  tabUrl: string,
): Promise<void> {
  await cr.runtime.sendMessage({ type: 'START_RECORDING', tabId, tabUrl })
}

export async function sendStopRecording(cr: typeof chrome): Promise<void> {
  await cr.runtime.sendMessage({ type: 'STOP_RECORDING' })
}

/** Abre a página "Minhas Reuniões" (review sem ?rec → lista de gravações). */
export function openMeetingsPage(cr: typeof chrome): void {
  cr.tabs.create({ url: cr.runtime.getURL('src/review/index.html') })
}

export async function queryRecordingStatus(cr: typeof chrome): Promise<{ isRecording: boolean }> {
  try {
    const res = await cr.runtime.sendMessage({ type: 'GET_STATUS' })
    return { isRecording: !!res?.isRecording }
  } catch {
    return { isRecording: false }
  }
}
