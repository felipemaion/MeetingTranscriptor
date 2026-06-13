import { describe, it, expect, beforeEach } from 'vitest'
import 'fake-indexeddb/auto'
import { saveRecording, getRecording, listRecordings } from '../src/storage/recordings'

const mockRec = {
  id: 'rec-001',
  title: 'Reunião — 12/06 16:30',
  url: 'https://meet.google.com/abc-defg-hij',
  startedAt: 1718200000000,
  durationMs: 120000,
  mimeType: 'audio/webm;codecs=opus',
  blob: new Blob(['audio-data'], { type: 'audio/webm' }),
}

describe('storage: recordings', () => {
  it('salva e recupera um registro pelo id', async () => {
    await saveRecording(mockRec)
    const rec = await getRecording(mockRec.id)
    expect(rec.id).toBe(mockRec.id)
    expect(rec.title).toBe(mockRec.title)
    // fake-indexeddb serializa Blob via structuredClone; verificamos que o campo existe
    expect(rec.blob).toBeTruthy()
  })

  it('listRecordings retorna registros sem o blob', async () => {
    const list = await listRecordings()
    const found = list.find(r => r.id === mockRec.id)
    expect(found).toBeDefined()
    expect((found as Record<string, unknown>).blob).toBeUndefined()
  })

  it('getRecording lança erro para id inexistente', async () => {
    await expect(getRecording('nao-existe')).rejects.toThrow()
  })

  it('salvar o mesmo id sobrescreve o registro', async () => {
    const updated = { ...mockRec, title: 'Título Atualizado' }
    await saveRecording(updated)
    const rec = await getRecording(mockRec.id)
    expect(rec.title).toBe('Título Atualizado')
  })
})
