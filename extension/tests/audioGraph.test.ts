import { describe, it, expect, vi, beforeEach } from 'vitest'
import { buildAudioGraph } from '../src/offscreen/audioGraph'

function makeMockNode() {
  return { connect: vi.fn(), disconnect: vi.fn() }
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
})
