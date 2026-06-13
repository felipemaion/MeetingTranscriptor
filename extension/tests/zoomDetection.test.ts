import { describe, it, expect } from 'vitest'
import { isZoomUrl, extractZoomMeetingId } from '../src/background/zoomDetection'
import { isZoomCallActive, hasZoomCallEnded } from '../src/content/zoomCallDetection'

function makeDoc(bodyHtml: string): Document {
  const doc = document.implementation.createHTMLDocument()
  doc.body.innerHTML = bodyHtml
  return doc
}

describe('isZoomUrl', () => {
  it('detecta URL do cliente web Zoom (wc/join)', () => {
    expect(isZoomUrl('https://us02web.zoom.us/wc/123456789/join')).toBe(true)
  })

  it('detecta URL com subdomínio diferente', () => {
    expect(isZoomUrl('https://zoom.us/wc/987654321/join')).toBe(true)
  })

  it('detecta URL wc sem join path', () => {
    expect(isZoomUrl('https://zoom.us/wc/123456789')).toBe(true)
  })

  it('rejeita página de join nativa (não web client)', () => {
    expect(isZoomUrl('https://zoom.us/j/123456789')).toBe(false)
  })

  it('rejeita homepage do Zoom', () => {
    expect(isZoomUrl('https://zoom.us/')).toBe(false)
  })

  it('rejeita URL do Meet', () => {
    expect(isZoomUrl('https://meet.google.com/abc-defg-hij')).toBe(false)
  })

  it('rejeita URL vazia', () => {
    expect(isZoomUrl('')).toBe(false)
  })
})

describe('extractZoomMeetingId', () => {
  it('extrai ID de reunião do web client', () => {
    expect(extractZoomMeetingId('https://zoom.us/wc/123456789/join')).toBe('123456789')
  })

  it('retorna null para URL sem ID de reunião', () => {
    expect(extractZoomMeetingId('https://zoom.us/')).toBeNull()
  })
})

describe('isZoomCallActive', () => {
  it('retorna true quando botão de sair do Zoom existe', () => {
    const doc = makeDoc(`<button aria-label="Leave">Leave</button>`)
    expect(isZoomCallActive(doc)).toBe(true)
  })

  it('retorna true quando elemento footer do Zoom existe', () => {
    const doc = makeDoc(`<div class="footer-button__leave-btn">Leave</div>`)
    expect(isZoomCallActive(doc)).toBe(true)
  })

  it('retorna true com atributo data-testid do Zoom', () => {
    const doc = makeDoc(`<button data-testid="leave-btn">Leave</button>`)
    expect(isZoomCallActive(doc)).toBe(true)
  })

  it('retorna false em DOM vazio', () => {
    expect(isZoomCallActive(makeDoc(''))).toBe(false)
  })
})

describe('hasZoomCallEnded', () => {
  it('retorna true quando reunião foi encerrada pelo host', () => {
    const doc = makeDoc(`<div>This meeting has been ended by the host</div>`)
    expect(hasZoomCallEnded(doc)).toBe(true)
  })

  it('retorna true quando mensagem de saída existe', () => {
    const doc = makeDoc(`<div>You have left the meeting</div>`)
    expect(hasZoomCallEnded(doc)).toBe(true)
  })

  it('retorna false durante chamada ativa', () => {
    const doc = makeDoc(`<button aria-label="Leave">Leave</button>`)
    expect(hasZoomCallEnded(doc)).toBe(false)
  })

  it('retorna false em DOM vazio', () => {
    expect(hasZoomCallEnded(makeDoc(''))).toBe(false)
  })
})
