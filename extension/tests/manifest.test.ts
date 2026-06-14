import { describe, it, expect } from 'vitest'
import manifest from '../manifest.json'

describe('manifest MV3 — entradas obrigatórias', () => {
  it('declara offscreen.html em web_accessible_resources', () => {
    const war = manifest.web_accessible_resources ?? []
    const resources = war.flatMap((entry: { resources: string[] }) => entry.resources)
    expect(resources).toContain('src/offscreen/offscreen.html')
  })

  it('declara src/review/index.html em web_accessible_resources', () => {
    const war = manifest.web_accessible_resources ?? []
    const resources = war.flatMap((entry: { resources: string[] }) => entry.resources)
    expect(resources).toContain('src/review/index.html')
  })

  it('declara host_permissions para Teams e Zoom', () => {
    const hp: string[] = manifest.host_permissions ?? []
    expect(hp).toContain('https://teams.microsoft.com/*')
    expect(hp).toContain('https://teams.live.com/*')
    expect(hp).toContain('https://*.zoom.us/*')
  })

  it('declara content_scripts para Teams', () => {
    const cs = manifest.content_scripts ?? []
    const teamsScript = cs.find((entry: { matches: string[] }) =>
      entry.matches.some((m: string) => m.includes('teams.microsoft.com')),
    )
    expect(teamsScript).toBeDefined()
  })

  it('declara content_scripts para Zoom', () => {
    const cs = manifest.content_scripts ?? []
    const zoomScript = cs.find((entry: { matches: string[] }) =>
      entry.matches.some((m: string) => m.includes('zoom.us')),
    )
    expect(zoomScript).toBeDefined()
  })
})
