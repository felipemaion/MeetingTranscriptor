// Cliente web Zoom: *.zoom.us/wc/<meeting-id>[/...]
const ZOOM_WC_RE = /^\/wc\/(\d+)/

export function isZoomUrl(url: string): boolean {
  try {
    const { hostname, pathname } = new URL(url)
    return (hostname === 'zoom.us' || hostname.endsWith('.zoom.us')) && ZOOM_WC_RE.test(pathname)
  } catch {
    return false
  }
}

export function extractZoomMeetingId(url: string): string | null {
  try {
    const { hostname, pathname } = new URL(url)
    if (hostname !== 'zoom.us' && !hostname.endsWith('.zoom.us')) return null
    const match = pathname.match(ZOOM_WC_RE)
    return match ? match[1] : null
  } catch {
    return null
  }
}
