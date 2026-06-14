import { describe, it, expect } from 'vitest'
import { getCallDetectors } from '../src/content/platformDetect'
import { isCallActive, hasCallEnded } from '../src/content/callDetection'
import { isTeamsCallActive, hasTeamsCallEnded } from '../src/content/teamsCallDetection'
import { isZoomCallActive, hasZoomCallEnded } from '../src/content/zoomCallDetection'

describe('getCallDetectors', () => {
  it('retorna detectores do Meet para meet.google.com', () => {
    const d = getCallDetectors('meet.google.com')
    expect(d.isActive).toBe(isCallActive)
    expect(d.hasEnded).toBe(hasCallEnded)
  })

  it('retorna detectores do Teams para teams.microsoft.com', () => {
    const d = getCallDetectors('teams.microsoft.com')
    expect(d.isActive).toBe(isTeamsCallActive)
    expect(d.hasEnded).toBe(hasTeamsCallEnded)
  })

  it('retorna detectores do Teams para teams.live.com', () => {
    const d = getCallDetectors('teams.live.com')
    expect(d.isActive).toBe(isTeamsCallActive)
    expect(d.hasEnded).toBe(hasTeamsCallEnded)
  })

  it('retorna detectores do Zoom para zoom.us', () => {
    const d = getCallDetectors('zoom.us')
    expect(d.isActive).toBe(isZoomCallActive)
    expect(d.hasEnded).toBe(hasZoomCallEnded)
  })

  it('retorna detectores do Zoom para subdomínio *.zoom.us', () => {
    const d = getCallDetectors('us02web.zoom.us')
    expect(d.isActive).toBe(isZoomCallActive)
    expect(d.hasEnded).toBe(hasZoomCallEnded)
  })

  it('retorna detectores do Meet como fallback para hostname desconhecido', () => {
    const d = getCallDetectors('unknown.example.com')
    expect(d.isActive).toBe(isCallActive)
    expect(d.hasEnded).toBe(hasCallEnded)
  })
})
