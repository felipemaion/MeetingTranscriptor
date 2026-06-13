import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { createIndicator, removeIndicator, INDICATOR_ID } from '../src/content/recordingIndicator'

describe('recordingIndicator', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('insere o indicador no DOM com o id correto', () => {
    createIndicator()
    expect(document.getElementById(INDICATOR_ID)).not.toBeNull()
  })

  it('não duplica o indicador se chamado duas vezes', () => {
    createIndicator()
    createIndicator()
    const count = document.querySelectorAll(`#${INDICATOR_ID}`).length
    expect(count).toBe(1)
  })

  it('remove o indicador do DOM', () => {
    createIndicator()
    removeIndicator()
    expect(document.getElementById(INDICATOR_ID)).toBeNull()
  })

  it('removeIndicator não lança se indicador não existe', () => {
    expect(() => removeIndicator()).not.toThrow()
  })
})
