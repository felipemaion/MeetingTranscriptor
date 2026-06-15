export function showMeetingBadge(cr: typeof chrome): void {
  cr.action.setBadgeText({ text: 'REC?' })
  cr.action.setBadgeBackgroundColor({ color: '#FF9800' })
  cr.action.setTitle({ title: 'Clique para gravar' })
}

export function clearBadge(cr: typeof chrome): void {
  cr.action.setBadgeText({ text: '' })
  cr.action.setTitle({ title: 'MeetingTranscriptor' })
}
