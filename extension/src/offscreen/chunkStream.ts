export interface ChunkState {
  streamId: string
  seq: number
  offsetMs: number
}

export interface Segment {
  start: number
  end: number
  text: string
}

export function buildChunkState(streamId: string): ChunkState {
  return { streamId, seq: 0, offsetMs: 0 }
}

export function advanceChunkState(state: ChunkState, durationMs: number): ChunkState {
  return { ...state, seq: state.seq + 1, offsetMs: state.offsetMs + durationMs }
}

export function adjustSegmentTimestamps(segments: Segment[], offsetSeconds: number): Segment[] {
  return segments.map(s => ({ ...s, start: s.start + offsetSeconds, end: s.end + offsetSeconds }))
}

export function buildChunkFormData(state: ChunkState, blob: Blob): FormData {
  const fd = new FormData()
  fd.append('stream_id', state.streamId)
  fd.append('seq', String(state.seq))
  fd.append('file', blob)
  return fd
}
