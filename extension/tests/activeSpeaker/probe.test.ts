import { describe, it, expect, beforeEach } from 'vitest'
import { lerFalanteAtivo } from '../../src/content/activeSpeaker/probe'

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('lerFalanteAtivo (mecanismo de extração)', () => {
  it('devolve null quando nenhum tile está falando', () => {
    document.body.innerHTML = `<div class="tile"><span class="nome">Ana</span></div>`
    expect(
      lerFalanteAtivo(document, { falandoAgora: ['.falando'], nomeSeletor: '.nome' }),
    ).toBeNull()
  })

  it('lê o nome pelo textContent do elemento de nome dentro do tile falante', () => {
    document.body.innerHTML = `
      <div class="tile falando"><span class="nome">Ana Silva</span></div>
      <div class="tile"><span class="nome">Bruno</span></div>`
    expect(
      lerFalanteAtivo(document, { falandoAgora: ['.falando'], nomeSeletor: '.nome' }),
    ).toBe('Ana Silva')
  })

  it('lê o nome por atributo (ex.: aria-label)', () => {
    document.body.innerHTML = `<div class="tile falando" aria-label="Carla Souza"></div>`
    expect(
      lerFalanteAtivo(document, { falandoAgora: ['.falando'], nomeAtributo: 'aria-label' }),
    ).toBe('Carla Souza')
  })

  it('tenta os seletores candidatos em ordem e usa o primeiro que casa', () => {
    document.body.innerHTML = `<div data-tid="voice-level-stream-outline"><span class="nome">Diego</span></div>`
    expect(
      lerFalanteAtivo(document, {
        falandoAgora: ['.naoexiste', '[data-tid="voice-level-stream-outline"]'],
        nomeSeletor: '.nome',
      }),
    ).toBe('Diego')
  })

  it('sobe do realce de fala até o tile do participante e lê o nome lá', () => {
    // Caso real: o "anel de fala" é um filho do tile; o nome está noutro filho.
    document.body.innerHTML = `
      <div class="tile" data-tid="participant">
        <span class="nome">Eva Lima</span>
        <div class="anel-fala"></div>
      </div>`
    expect(
      lerFalanteAtivo(document, {
        falandoAgora: ['.anel-fala'],
        tileAncestor: '[data-tid="participant"]',
        nomeSeletor: '.nome',
      }),
    ).toBe('Eva Lima')
  })

  it('ignora nome vazio/em branco', () => {
    document.body.innerHTML = `<div class="tile falando"><span class="nome">   </span></div>`
    expect(
      lerFalanteAtivo(document, { falandoAgora: ['.falando'], nomeSeletor: '.nome' }),
    ).toBeNull()
  })
})
