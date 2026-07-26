import { describe, it, expect } from 'vitest'
import { GravadorDeFalantes } from '../../src/content/activeSpeaker/timeline'

// t0 = 1000ms (relógio absoluto); tempos dos eventos são relativos a t0.
const T0 = 1000

describe('GravadorDeFalantes', () => {
  it('um único falante do início ao fim vira um intervalo', () => {
    const g = new GravadorDeFalantes(T0)
    g.observar('Ana', T0 + 0)
    g.observar('Ana', T0 + 2000)
    expect(g.finalizar(T0 + 5000)).toEqual([{ name: 'Ana', startMs: 0, endMs: 5000 }])
  })

  it('troca de falante fecha o intervalo anterior e abre outro', () => {
    const g = new GravadorDeFalantes(T0)
    g.observar('Ana', T0 + 0)
    g.observar('Bruno', T0 + 3000)
    expect(g.finalizar(T0 + 4000)).toEqual([
      { name: 'Ana', startMs: 0, endMs: 3000 },
      { name: 'Bruno', startMs: 3000, endMs: 4000 },
    ])
  })

  it('observações repetidas do mesmo falante não fragmentam o intervalo', () => {
    const g = new GravadorDeFalantes(T0)
    g.observar('Ana', T0 + 0)
    g.observar('Ana', T0 + 1000)
    g.observar('Ana', T0 + 2000)
    expect(g.finalizar(T0 + 3000)).toEqual([{ name: 'Ana', startMs: 0, endMs: 3000 }])
  })

  it('silêncio (null) entre falas não gera intervalo de silêncio (vira gap)', () => {
    const g = new GravadorDeFalantes(T0)
    g.observar('Ana', T0 + 0)
    g.observar(null, T0 + 2000) // ninguém falando
    g.observar('Bruno', T0 + 4000)
    expect(g.finalizar(T0 + 6000)).toEqual([
      { name: 'Ana', startMs: 0, endMs: 2000 },
      { name: 'Bruno', startMs: 4000, endMs: 6000 },
    ])
  })

  it('observar null sem intervalo aberto não faz nada', () => {
    const g = new GravadorDeFalantes(T0)
    g.observar(null, T0 + 100)
    expect(g.finalizar(T0 + 500)).toEqual([])
  })

  it('finalizar sem nenhuma observação devolve timeline vazia', () => {
    const g = new GravadorDeFalantes(T0)
    expect(g.finalizar(T0 + 1000)).toEqual([])
  })

  it('detecta cinco falantes distintos numa reunião em grupo', () => {
    const g = new GravadorDeFalantes(T0)
    const nomes = ['Ana', 'Bruno', 'Carla', 'Diego', 'Eva']
    nomes.forEach((nome, i) => g.observar(nome, T0 + i * 1000))
    const timeline = g.finalizar(T0 + nomes.length * 1000)
    expect(new Set(timeline.map((e) => e.name)).size).toBe(5)
  })
})
