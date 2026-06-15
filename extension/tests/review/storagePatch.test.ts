import { describe, it, expect } from 'vitest'
import 'fake-indexeddb/auto'
import { saveRecording, getRecording, patchRecording, deleteRecording } from '../../src/review/storage'
import type { Recording } from '../../src/review/storage'

function makeRec(id: string): Recording {
  return {
    id,
    title: 'Reunião — 12/06',
    url: 'https://meet.google.com/abc',
    startedAt: 1718200000000,
    durationMs: 60000,
    mimeType: 'audio/webm;codecs=opus',
    blob: new Blob(['audio'], { type: 'audio/webm' }),
  }
}

describe('patchRecording', () => {
  it('atualiza só os campos do patch, preservando o resto', async () => {
    await saveRecording(makeRec('p-1'))
    await patchRecording('p-1', { title: 'Renomeada' })
    const rec = await getRecording('p-1')
    expect(rec.title).toBe('Renomeada')
    expect(rec.blob).toBeTruthy()
    expect(rec.url).toBe('https://meet.google.com/abc')
  })

  it('persiste a transcrição', async () => {
    await saveRecording(makeRec('p-2'))
    const transcript = {
      duration: 60, language: 'pt', speakers: ['SPEAKER_00'],
      segments: [{ id: 0, start: 0, end: 1, text: 'oi', speaker: 'SPEAKER_00' }],
    }
    await patchRecording('p-2', { transcript })
    const rec = await getRecording('p-2')
    expect(rec.transcript?.segments[0].text).toBe('oi')
  })

  it('persiste a ata (summary)', async () => {
    await saveRecording(makeRec('p-3'))
    await patchRecording('p-3', { summary: '## Objetivo\n- testar' })
    const rec = await getRecording('p-3')
    expect(rec.summary).toContain('Objetivo')
  })

  it('rejeita id inexistente', async () => {
    await expect(patchRecording('nao-existe', { title: 'x' })).rejects.toThrow()
  })

  it('deleteRecording remove o registro inteiro', async () => {
    await saveRecording(makeRec('p-del'))
    await deleteRecording('p-del')
    await expect(getRecording('p-del')).rejects.toThrow()
  })
})
