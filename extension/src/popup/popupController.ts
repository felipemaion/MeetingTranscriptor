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

export async function queryRecordingStatus(cr: typeof chrome): Promise<{ isRecording: boolean }> {
  try {
    return await cr.runtime.sendMessage({ type: 'GET_STATUS' })
  } catch {
    return { isRecording: false }
  }
}
