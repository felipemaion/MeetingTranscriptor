import { describe, it, expect, vi, beforeEach } from 'vitest'
import { buildImportedRecording, importAudioRecording } from '../../src/review/audioImport'

const saveRecording = vi.fn().mockResolvedValue(undefined)
vi.mock('../../src/review/storage', () => ({
  saveRecording: (...a: unknown[]) => saveRecording(...a),
}))

beforeEach(() => saveRecording.mockClear())

function makeFile(name: string, type = 'audio/mp4', lastModified = 1718200000000): File {
  return new File(['conteudo-de-audio'], name, { type, lastModified })
}

describe('buildImportedRecording', () => {
  it('usa o nome do arquivo (sem extensão) como título', () => {
    const rec = buildImportedRecording(makeFile('Reunião Magna.m4a'), 'id-1', 5000, 999)
    expect(rec.title).toBe('Reunião Magna')
    expect(rec.mimeType).toBe('audio/mp4')
    expect(rec.durationMs).toBe(5000)
    expect(rec.startedAt).toBe(1718200000000) // lastModified do arquivo
    expect(rec.blob).toBeInstanceOf(Blob)
  })

  it('cai no fallback de mimeType e data quando ausentes', () => {
    const f = new File(['x'], 'sem-tipo', { type: '', lastModified: 0 })
    const rec = buildImportedRecording(f, 'id-2', 0, 12345)
    expect(rec.mimeType).toBe('audio/mpeg')
    expect(rec.startedAt).toBe(12345)
    expect(rec.title).toBe('sem-tipo')
  })
})

describe('importAudioRecording', () => {
  it('salva a gravação importada e devolve o id', async () => {
    const probe = vi.fn().mockResolvedValue(7000)
    const id = await importAudioRecording(makeFile('aula.mp3', 'audio/mpeg'), probe)
    expect(saveRecording).toHaveBeenCalledTimes(1)
    const rec = saveRecording.mock.calls[0][0]
    expect(rec.id).toBe(id)
    expect(rec.title).toBe('aula')
    expect(rec.durationMs).toBe(7000)
  })
})
