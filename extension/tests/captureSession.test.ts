import { describe, it, expect } from 'vitest'
import { buildRecordingTitle, buildRecording } from '../src/offscreen/captureSession'

describe('buildRecordingTitle', () => {
  it('formata data e hora corretamente', () => {
    const startedAt = new Date('2026-06-14T16:30:00').getTime()
    expect(buildRecordingTitle('https://meet.google.com/abc', startedAt)).toBe('Reunião — 14/06 16:30')
  })

  it('preenche zeros à esquerda em dígitos menores que 10', () => {
    const startedAt = new Date('2026-01-05T09:05:00').getTime()
    expect(buildRecordingTitle('https://meet.google.com/abc', startedAt)).toBe('Reunião — 05/01 09:05')
  })
})

describe('buildRecording', () => {
  it('constrói objeto Recording com campos corretos', () => {
    const blob = new Blob(['audio'], { type: 'audio/webm' })
    const startedAt = new Date('2026-06-01T10:00:00').getTime() // data passada garantida
    const rec = buildRecording('rec-123', 'https://meet.google.com/abc', startedAt, blob, 'audio/webm;codecs=opus')

    expect(rec.id).toBe('rec-123')
    expect(rec.title).toBe('Reunião — 01/06 10:00')
    expect(rec.url).toBe('https://meet.google.com/abc')
    expect(rec.startedAt).toBe(startedAt)
    expect(rec.blob).toBe(blob)
    expect(rec.mimeType).toBe('audio/webm;codecs=opus')
    expect(rec.durationMs).toBeGreaterThanOrEqual(0)
  })
})
