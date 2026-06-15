import { isMeetUrl } from '../background/meetDetection'
import { isTeamsUrl } from '../background/teamsDetection'
import { isZoomUrl } from '../background/zoomDetection'

/**
 * Verdadeiro se a URL é de uma sala de reunião suportada (Meet/Teams/Zoom).
 * Detecção por URL — robusta, independe do DOM/idioma. Fonte única usada pelo
 * service worker (badge) e pelo content script (banner "reunião detectada").
 */
export function isSupportedMeetingUrl(url: string): boolean {
  return isMeetUrl(url) || isTeamsUrl(url) || isZoomUrl(url)
}
