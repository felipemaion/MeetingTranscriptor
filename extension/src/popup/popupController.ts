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

/**
 * Estado da permissão de microfone para a origem da extensão. Retorna
 * 'unknown' se a Permissions API não estiver disponível ou falhar.
 */
export async function getMicPermissionState(
  nav: Pick<Navigator, 'permissions'> = navigator,
): Promise<PermissionState | 'unknown'> {
  try {
    const status = await nav.permissions.query({ name: 'microphone' as PermissionName })
    return status.state
  } catch {
    return 'unknown'
  }
}

export async function queryRecordingStatus(cr: typeof chrome): Promise<{ isRecording: boolean }> {
  try {
    const res = await cr.runtime.sendMessage({ type: 'GET_STATUS' })
    return { isRecording: !!res?.isRecording }
  } catch {
    return { isRecording: false }
  }
}
