import { describe, it, expect, beforeEach } from 'vitest'
import { isCallActive, hasCallEnded } from '../src/content/callDetection'

function makeDoc(bodyHtml: string): Document {
  const doc = document.implementation.createHTMLDocument()
  doc.body.innerHTML = bodyHtml
  return doc
}

describe('isCallActive', () => {
  it('retorna true quando botão de encerrar chamada existe', () => {
    const doc = makeDoc(`
      <div data-call-ended="false">
        <button aria-label="Encerrar chamada"></button>
      </div>
    `)
    expect(isCallActive(doc)).toBe(true)
  })

  it('retorna true quando elemento leave-call-button existe', () => {
    const doc = makeDoc(`<div data-leave-call-button></div>`)
    expect(isCallActive(doc)).toBe(true)
  })

  it('retorna false em DOM vazio', () => {
    const doc = makeDoc('')
    expect(isCallActive(doc)).toBe(false)
  })

  it('retorna false quando apenas container de reunião não iniciada', () => {
    const doc = makeDoc(`<div data-meeting-title="Reunião">Aguardando...</div>`)
    expect(isCallActive(doc)).toBe(false)
  })
})

describe('hasCallEnded', () => {
  it('retorna true quando tela de saída do Meet é exibida', () => {
    const doc = makeDoc(`<div data-call-ended="true"></div>`)
    expect(hasCallEnded(doc)).toBe(true)
  })

  it('retorna true quando mensagem de chamada encerrada existe', () => {
    const doc = makeDoc(`<h1>Você saiu da reunião</h1>`)
    expect(hasCallEnded(doc)).toBe(true)
  })

  it('retorna false durante chamada ativa', () => {
    const doc = makeDoc(`<button aria-label="Encerrar chamada"></button>`)
    expect(hasCallEnded(doc)).toBe(false)
  })

  it('retorna false em DOM vazio', () => {
    const doc = makeDoc('')
    expect(hasCallEnded(doc)).toBe(false)
  })
})
