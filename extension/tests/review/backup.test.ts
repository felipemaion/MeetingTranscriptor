import { describe, it, expect, vi, beforeEach } from 'vitest'
import { buildBackup, importBackup } from '../../src/review/backup'
import type { Recording } from '../../src/review/storage'

const getAllRecordings = vi.fn()
const saveRecording = vi.fn().mockResolvedValue(undefined)

vi.mock('../../src/review/storage', () => ({
  getAllRecordings: (...a: unknown[]) => getAllRecordings(...a),
  saveRecording: (...a: unknown[]) => saveRecording(...a),
}))

function makeRec(id: string): Recording {
  return {
    id,
    title: `Reunião ${id}`,
    url: 'https://meet.google.com/abc',
    startedAt: 1718200000000,
    durationMs: 60000,
    mimeType: 'audio/webm;codecs=opus',
    blob: new Blob([`audio-${id}`], { type: 'audio/webm' }),
    transcript: {
      duration: 60, language: 'pt', speakers: ['SPEAKER_00'],
      segments: [{ id: 0, start: 0, end: 1, text: 'oi', speaker: 'SPEAKER_00' }],
    },
    summary: '## Objetivo\n- testar',
  }
}

beforeEach(() => {
  localStorage.clear()
  getAllRecordings.mockReset()
  saveRecording.mockClear()
})

describe('backup export/import', () => {
  it('exporta e reimporta preservando áudio, transcrição, ata e nomes', async () => {
    getAllRecordings.mockResolvedValue([makeRec('b1')])
    localStorage.setItem('speaker_names:b1', JSON.stringify({ SPEAKER_00: 'Felipe' }))

    const backup = await buildBackup(123)
    expect(backup.app).toBe('MeetingTranscriptor')
    expect(backup.recordings).toHaveLength(1)
    expect(backup.recordings[0].speakerNames).toEqual({ SPEAKER_00: 'Felipe' })

    // Restaura num ambiente limpo
    localStorage.clear()
    const n = await importBackup(backup)
    expect(n).toBe(1)

    const rec = saveRecording.mock.calls[0][0] as Recording
    expect(rec.id).toBe('b1')
    expect(rec.title).toBe('Reunião b1')
    expect(rec.transcript?.segments[0].text).toBe('oi')
    expect(rec.summary).toContain('Objetivo')
    expect(await rec.blob.text()).toBe('audio-b1') // áudio sobreviveu ao round-trip base64
    expect(JSON.parse(localStorage.getItem('speaker_names:b1')!)).toEqual({ SPEAKER_00: 'Felipe' })
  })

  it('exporta várias reuniões', async () => {
    getAllRecordings.mockResolvedValue([makeRec('m1'), makeRec('m2')])
    const backup = await buildBackup(1)
    expect(backup.recordings.map((r) => r.id)).toEqual(['m1', 'm2'])
  })

  it('rejeita arquivo de backup inválido', async () => {
    await expect(importBackup({ foo: 'bar' } as never)).rejects.toThrow(/inválido/i)
    expect(saveRecording).not.toHaveBeenCalled()
  })
})
