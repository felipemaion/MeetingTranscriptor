import { describe, it, expect, beforeEach } from 'vitest'
import { getSettings, saveSettings, backendUrl, DEFAULT_SETTINGS } from '../../src/shared/settings'

beforeEach(() => localStorage.clear())

describe('settings', () => {
  it('retorna os padrões quando não há nada salvo', () => {
    expect(getSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('salva e mescla com os padrões', () => {
    saveSettings({ ataModel: 'opus' })
    const s = getSettings()
    expect(s.ataModel).toBe('opus')
    expect(s.backendUrl).toBe(DEFAULT_SETTINGS.backendUrl) // resto preservado
  })

  it('backendUrl remove a barra final', () => {
    saveSettings({ backendUrl: 'http://127.0.0.1:9000/' })
    expect(backendUrl()).toBe('http://127.0.0.1:9000')
  })

  it('tolera JSON corrompido caindo nos padrões', () => {
    localStorage.setItem('app_settings', '{quebrado')
    expect(getSettings()).toEqual(DEFAULT_SETTINGS)
  })
})
