import { describe, it, expect } from 'vitest'
import { isMeetUrl, extractMeetCode } from '../src/background/meetDetection'

describe('isMeetUrl', () => {
  it('detecta URL de sala ativa do Meet', () => {
    expect(isMeetUrl('https://meet.google.com/abc-defg-hij')).toBe(true)
  })

  it('detecta URL com subdomínio regional', () => {
    expect(isMeetUrl('https://meet.google.com/abc-defg-hij?authuser=0')).toBe(true)
  })

  it('rejeita página inicial do Meet (sem sala)', () => {
    expect(isMeetUrl('https://meet.google.com/')).toBe(false)
  })

  it('rejeita URL de outro serviço Google', () => {
    expect(isMeetUrl('https://calendar.google.com/abc-defg-hij')).toBe(false)
  })

  it('rejeita URL vazia', () => {
    expect(isMeetUrl('')).toBe(false)
  })

  it('rejeita URL inválida', () => {
    expect(isMeetUrl('not-a-url')).toBe(false)
  })
})

describe('extractMeetCode', () => {
  it('extrai o código de sala', () => {
    expect(extractMeetCode('https://meet.google.com/abc-defg-hij')).toBe('abc-defg-hij')
  })

  it('retorna null para URL sem sala', () => {
    expect(extractMeetCode('https://meet.google.com/')).toBeNull()
  })

  it('retorna null para URL fora do Meet', () => {
    expect(extractMeetCode('https://google.com/abc')).toBeNull()
  })
})
