import { isCallActive, hasCallEnded } from './callDetection'
import { isTeamsCallActive, hasTeamsCallEnded } from './teamsCallDetection'
import { isZoomCallActive, hasZoomCallEnded } from './zoomCallDetection'

type Detectors = {
  isActive: (doc: Document) => boolean
  hasEnded: (doc: Document) => boolean
}

export function getCallDetectors(hostname: string): Detectors {
  if (hostname === 'teams.microsoft.com' || hostname === 'teams.live.com') {
    return { isActive: isTeamsCallActive, hasEnded: hasTeamsCallEnded }
  }
  if (hostname === 'zoom.us' || hostname.endsWith('.zoom.us')) {
    return { isActive: isZoomCallActive, hasEnded: hasZoomCallEnded }
  }
  return { isActive: isCallActive, hasEnded: hasCallEnded }
}
