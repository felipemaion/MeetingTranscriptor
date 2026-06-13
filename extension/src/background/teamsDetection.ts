// teams.microsoft.com: /l/meetup-join/... ou hash #/calls/...
// teams.live.com: /meet/<id>
const TEAMS_JOIN_RE = /\/l\/meetup-join\//
const TEAMS_LIVE_RE = /^\/meet\/(\d+)/

export function isTeamsUrl(url: string): boolean {
  try {
    const { hostname, pathname, hash } = new URL(url)
    if (hostname === 'teams.microsoft.com') {
      return TEAMS_JOIN_RE.test(pathname) || hash.startsWith('#/calls')
    }
    if (hostname === 'teams.live.com') {
      return TEAMS_LIVE_RE.test(pathname)
    }
    return false
  } catch {
    return false
  }
}

export function extractTeamsMeetingId(url: string): string | null {
  try {
    const { hostname, pathname } = new URL(url)
    if (hostname === 'teams.live.com') {
      const match = pathname.match(TEAMS_LIVE_RE)
      return match ? match[1] : null
    }
    return null
  } catch {
    return null
  }
}
