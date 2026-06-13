import { describe, it, expect } from 'vitest'
import {
  buildChunkState,
  advanceChunkState,
  adjustSegmentTimestamps,
  buildChunkFormData,
} from '../src/offscreen/chunkStream'

const STREAM_ID = 'test-stream-001'

describe('buildChunkState', () => {
  it('inicia com seq=0 e offsetMs=0', () => {
    const s = buildChunkState(STREAM_ID)
    expect(s.seq).toBe(0)
    expect(s.offsetMs).toBe(0)
    expect(s.streamId).toBe(STREAM_ID)
  })
})

describe('advanceChunkState', () => {
  it('incrementa seq e acumula offsetMs', () => {
    const next = advanceChunkState(buildChunkState(STREAM_ID), 25000)
    expect(next.seq).toBe(1)
    expect(next.offsetMs).toBe(25000)
  })

  it('é pura — não muta o estado anterior', () => {
    const state = buildChunkState(STREAM_ID)
    advanceChunkState(state, 25000)
    expect(state.seq).toBe(0)
  })

  it('acumula corretamente em múltiplos chunks', () => {
    let s = buildChunkState(STREAM_ID)
    s = advanceChunkState(s, 25000)
    s = advanceChunkState(s, 22000)
    expect(s.seq).toBe(2)
    expect(s.offsetMs).toBe(47000)
  })
})

describe('adjustSegmentTimestamps', () => {
  const segs = [
    { start: 0, end: 2.5, text: 'Olá' },
    { start: 2.5, end: 5.0, text: 'tudo bem' },
  ]

  it('soma o offset a todos os segmentos', () => {
    const adj = adjustSegmentTimestamps(segs, 30)
    expect(adj[0].start).toBeCloseTo(30)
    expect(adj[0].end).toBeCloseTo(32.5)
    expect(adj[1].start).toBeCloseTo(32.5)
    expect(adj[1].end).toBeCloseTo(35)
  })

  it('preserva o texto', () => {
    expect(adjustSegmentTimestamps(segs, 10)[0].text).toBe('Olá')
  })

  it('é pura — não muta o input', () => {
    adjustSegmentTimestamps(segs, 10)
    expect(segs[0].start).toBe(0)
  })

  it('offset 0 retorna timestamps idênticos', () => {
    const adj = adjustSegmentTimestamps(segs, 0)
    expect(adj[0].start).toBe(0)
    expect(adj[1].end).toBe(5.0)
  })
})

describe('buildChunkFormData', () => {
  it('inclui file, stream_id e seq', () => {
    const s = buildChunkState(STREAM_ID)
    const blob = new Blob(['audio'], { type: 'audio/webm' })
    const fd = buildChunkFormData(s, blob)
    expect(fd.get('stream_id')).toBe(STREAM_ID)
    expect(fd.get('seq')).toBe('0')
    expect(fd.get('file')).toBeInstanceOf(Blob)
  })

  it('reflete o seq correto após advance', () => {
    const s = advanceChunkState(buildChunkState(STREAM_ID), 25000)
    const fd = buildChunkFormData(s, new Blob(['x']))
    expect(fd.get('seq')).toBe('1')
  })
})
