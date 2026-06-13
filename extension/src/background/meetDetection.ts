// Padrão de código de sala: 3 grupos de 3-4 letras separados por hífen
const MEET_CODE_RE = /^\/([a-z0-9]+-[a-z0-9]+-[a-z0-9]+)\/?/i

export function isMeetUrl(url: string): boolean {
  try {
    const { hostname, pathname } = new URL(url)
    return hostname === 'meet.google.com' && MEET_CODE_RE.test(pathname)
  } catch {
    return false
  }
}

export function extractMeetCode(url: string): string | null {
  try {
    const { hostname, pathname } = new URL(url)
    if (hostname !== 'meet.google.com') return null
    const match = pathname.match(MEET_CODE_RE)
    return match ? match[1] : null
  } catch {
    return null
  }
}
