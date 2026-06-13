import { describe, it, expect, vi, beforeEach } from 'vitest'
import { buildAudioGraph } from '../src/offscreen/audioGraph'

function makeMockNode() {
  return { connect: vi.fn(), disconnect: vi.fn() }
}

function makeMockGainNode() {
  return { connect: vi.fn(), disconnect: vi.fn(), gain: { value: 1 } }
}

function makeMockContext() {
  const destination = makeMockNode()
  const merger = { ...makeMockNode(), numberOfInputs: 2 }

  return {
    destination,
    createMediaStreamSource: vi.fn(() => makeMockNode()),
    createChannelMerger: vi.fn(() => merger),
    createMediaStreamDestination: vi.fn(() => ({
      ...makeMockNode(),
      stream: { id: 'dest-stream' },
    })),
    createGain: vi.fn(() => makeMockGainNode()),
  }
}

describe('buildAudioGraph', () => {
  let ctx: ReturnType<typeof makeMockContext>
  let tabStream: MediaStream
  let micStream: MediaStream

  beforeEach(() => {
    ctx = makeMockContext()
    tabStream = { id: 'tab' } as unknown as MediaStream
    micStream = { id: 'mic' } as unknown as MediaStream
  })

  it('cria fontes para aba e microfone', () => {
    buildAudioGraph(ctx as unknown as AudioContext, tabStream, micStream)
    expect(ctx.createMediaStreamSource).toHaveBeenCalledTimes(2)
    expect(ctx.createMediaStreamSource).toHaveBeenCalledWith(tabStream)
    expect(ctx.createMediaStreamSource).toHaveBeenCalledWith(micStream)
  })

  it('cria merger e destino', () => {
    buildAudioGraph(ctx as unknown as AudioContext, tabStream, micStream)
    expect(ctx.createChannelMerger).toHaveBeenCalledWith(2)
    expect(ctx.createMediaStreamDestination).toHaveBeenCalledOnce()
  })

  it('retorna o stream de destino', () => {
    const result = buildAudioGraph(ctx as unknown as AudioContext, tabStream, micStream)
    expect(result.stream.id).toBe('dest-stream')
  })

  it('conecta as fontes ao merger e o merger ao destino', () => {
    const tabSrc = makeMockNode()
    const micSrc = makeMockNode()
    ctx.createMediaStreamSource
      .mockReturnValueOnce(tabSrc)
      .mockReturnValueOnce(micSrc)

    buildAudioGraph(ctx as unknown as AudioContext, tabStream, micStream)

    expect(tabSrc.connect).toHaveBeenCalled()
    expect(micSrc.connect).toHaveBeenCalled()
  })

  describe('opções de ganho (mitigação de eco)', () => {
    it('aplica ganho customizado ao mic quando micGain informado', () => {
      const gainNode = makeMockGainNode()
      ctx.createGain.mockReturnValue(gainNode)

      buildAudioGraph(ctx as unknown as AudioContext, tabStream, micStream, { micGain: 0.5 })

      expect(ctx.createGain).toHaveBeenCalled()
      expect(gainNode.gain.value).toBe(0.5)
    })

    it('aplica ganho customizado à aba quando tabGain informado', () => {
      const tabGainNode = makeMockGainNode()
      const micGainNode = makeMockGainNode()
      ctx.createGain
        .mockReturnValueOnce(tabGainNode)
        .mockReturnValueOnce(micGainNode)

      buildAudioGraph(ctx as unknown as AudioContext, tabStream, micStream, { tabGain: 0.8 })

      expect(tabGainNode.gain.value).toBe(0.8)
    })

    it('usa ganho padrão 1.0 quando nenhuma opção fornecida', () => {
      const gainNode = makeMockGainNode()
      ctx.createGain.mockReturnValue(gainNode)

      buildAudioGraph(ctx as unknown as AudioContext, tabStream, micStream)

      // gain nodes são criados com valor padrão 1.0
      expect(gainNode.gain.value).toBe(1.0)
    })
  })

  describe('modo tabOnly (fallback sem microfone)', () => {
    it('não cria fonte de microfone quando tabOnly=true', () => {
      buildAudioGraph(ctx as unknown as AudioContext, tabStream, micStream, { tabOnly: true })
      expect(ctx.createMediaStreamSource).toHaveBeenCalledTimes(1)
      expect(ctx.createMediaStreamSource).toHaveBeenCalledWith(tabStream)
    })

    it('cria merger com 1 canal quando tabOnly=true', () => {
      buildAudioGraph(ctx as unknown as AudioContext, tabStream, micStream, { tabOnly: true })
      expect(ctx.createChannelMerger).toHaveBeenCalledWith(1)
    })

    it('ainda retorna stream de destino válido no modo tabOnly', () => {
      const result = buildAudioGraph(ctx as unknown as AudioContext, tabStream, micStream, { tabOnly: true })
      expect(result.stream.id).toBe('dest-stream')
    })
  })
})
