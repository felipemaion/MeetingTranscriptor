// Badge do ícone. Aceita tabId opcional para badge por-aba (a detecção por URL
// marca cada aba de reunião individualmente).

// chrome.action.* com tabId rejeita ("No tab with id: N") se a aba fechou entre
// o evento e a chamada — badge é cosmético, engolimos a rejeição.
function ignorarAbaFechada(p: Promise<void> | void): void {
  p?.catch?.(() => { /* aba fechou */ })
}

export function showMeetingBadge(cr: typeof chrome, tabId?: number): void {
  ignorarAbaFechada(cr.action.setBadgeText({ text: 'REC?', ...(tabId != null ? { tabId } : {}) }))
  ignorarAbaFechada(cr.action.setBadgeBackgroundColor({ color: '#FF9800' }))
  ignorarAbaFechada(cr.action.setTitle({ title: 'Clique para gravar', ...(tabId != null ? { tabId } : {}) }))
}

export function clearBadge(cr: typeof chrome, tabId?: number): void {
  ignorarAbaFechada(cr.action.setBadgeText({ text: '', ...(tabId != null ? { tabId } : {}) }))
  ignorarAbaFechada(cr.action.setTitle({ title: 'MeetingTranscriptor', ...(tabId != null ? { tabId } : {}) }))
}

// Decide o badge de uma aba a partir da URL (independe de idioma/DOM).
// Não mexe no badge enquanto grava (o popup já indica "Gravando").
export function updateMeetingBadge(
  cr: typeof chrome,
  tabId: number,
  url: string | undefined,
  isMeeting: boolean,
  isRecording: boolean,
): void {
  if (isRecording) return
  if (url && isMeeting) showMeetingBadge(cr, tabId)
  else clearBadge(cr, tabId)
}
