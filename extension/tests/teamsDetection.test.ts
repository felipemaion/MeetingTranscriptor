import { describe, it, expect } from 'vitest'
import { isTeamsUrl, extractTeamsMeetingId } from '../src/background/teamsDetection'
import { isTeamsCallActive, hasTeamsCallEnded } from '../src/content/teamsCallDetection'

function makeDoc(bodyHtml: string): Document {
  const doc = document.implementation.createHTMLDocument()
  doc.body.innerHTML = bodyHtml
  return doc
}

describe('isTeamsUrl', () => {
  it('detecta URL de reunião Teams (microsoft.com)', () => {
    expect(isTeamsUrl('https://teams.microsoft.com/l/meetup-join/19%3Ameeting_abc/0')).toBe(true)
  })

  it('detecta URL da nova interface Teams', () => {
    expect(isTeamsUrl('https://teams.microsoft.com/v2/#/calls/active')).toBe(true)
  })

  it('detecta URL de reunião Teams Live (pessoal)', () => {
    expect(isTeamsUrl('https://teams.live.com/meet/9381234567890')).toBe(true)
  })

  it('rejeita página inicial do Teams sem reunião', () => {
    expect(isTeamsUrl('https://teams.microsoft.com/')).toBe(false)
  })

  it('rejeita URL de outro serviço Microsoft', () => {
    expect(isTeamsUrl('https://office.microsoft.com/teams')).toBe(false)
  })

  it('rejeita URL do Meet', () => {
    expect(isTeamsUrl('https://meet.google.com/abc-defg-hij')).toBe(false)
  })

  it('rejeita URL vazia', () => {
    expect(isTeamsUrl('')).toBe(false)
  })
})

describe('extractTeamsMeetingId', () => {
  it('extrai ID de reunião Teams Live', () => {
    expect(extractTeamsMeetingId('https://teams.live.com/meet/9381234567890')).toBe('9381234567890')
  })

  it('retorna null para URL sem ID de reunião', () => {
    expect(extractTeamsMeetingId('https://teams.microsoft.com/')).toBeNull()
  })
})

describe('isTeamsCallActive', () => {
  it('retorna true quando botão de sair da chamada existe', () => {
    const doc = makeDoc(`<button data-tid="hangup-main-btn">Leave</button>`)
    expect(isTeamsCallActive(doc)).toBe(true)
  })

  it('retorna true com aria-label Leave (en)', () => {
    const doc = makeDoc(`<button aria-label="Leave">Leave</button>`)
    expect(isTeamsCallActive(doc)).toBe(true)
  })

  it('retorna true com aria-label Sair (pt)', () => {
    const doc = makeDoc(`<button aria-label="Sair">Sair</button>`)
    expect(isTeamsCallActive(doc)).toBe(true)
  })

  it('retorna false em DOM vazio', () => {
    expect(isTeamsCallActive(makeDoc(''))).toBe(false)
  })
})

describe('hasTeamsCallEnded', () => {
  it('retorna true quando tela de chamada encerrada exibe mensagem', () => {
    const doc = makeDoc(`<div>You've left the meeting</div>`)
    expect(hasTeamsCallEnded(doc)).toBe(true)
  })

  it('retorna true com mensagem em português', () => {
    const doc = makeDoc(`<div>Você saiu da reunião</div>`)
    expect(hasTeamsCallEnded(doc)).toBe(true)
  })

  it('retorna false durante chamada ativa', () => {
    const doc = makeDoc(`<button data-tid="hangup-main-btn">Leave</button>`)
    expect(hasTeamsCallEnded(doc)).toBe(false)
  })

  it('retorna false em DOM vazio', () => {
    expect(hasTeamsCallEnded(makeDoc(''))).toBe(false)
  })
})
