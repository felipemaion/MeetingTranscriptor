import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import RecordingReview from '../../src/review/RecordingReview'

const getRecording = vi.fn()
const patchRecording = vi.fn().mockResolvedValue(undefined)

vi.mock('../../src/review/storage', () => ({
  getRecording: (...a: unknown[]) => getRecording(...a),
  patchRecording: (...a: unknown[]) => patchRecording(...a),
  deleteRecording: vi.fn().mockResolvedValue(undefined),
}))

const rec = {
  id: 'r-1',
  title: 'Reunião',
  url: 'https://meet.google.com/abc',
  startedAt: 1718200000000,
  durationMs: 60000,
  mimeType: 'audio/webm;codecs=opus',
  blob: new Blob(['audio'], { type: 'audio/webm' }),
  transcript: {
    duration: 10,
    language: 'pt',
    speakers: ['SPEAKER_00'],
    segments: [{ id: 0, start: 0, end: 2, text: 'oi', speaker: 'SPEAKER_00' }],
  },
}

let ataCount = 0

beforeEach(() => {
  patchRecording.mockClear()
  ataCount = 0
  getRecording.mockResolvedValue({ ...rec })
  vi.stubGlobal('fetch', vi.fn((url: string, opts?: { method?: string }) => {
    const u = String(url)
    if (u.includes('/api/summary/active')) {
      return Promise.resolve({ ok: true, json: async () => ({ active: 0 }) })
    }
    if (u.includes('/api/jobs')) {
      return Promise.resolve({ ok: true, json: async () => ({ jobs: [] }) })
    }
    if (u.includes('/api/summary') && opts?.method === 'POST') {
      ataCount += 1
      return Promise.resolve({ ok: true, json: async () => ({ markdown: `# Ata ${ataCount}` }) })
    }
    return Promise.resolve({ ok: true, json: async () => ({}) })
  }))
})

describe('RecordingReview — histórico de atas cresce a cada geração', () => {
  it('gerar ata duas vezes deixa duas entradas navegáveis', async () => {
    render(<RecordingReview recId="r-1" />)

    const botaoGerar = await screen.findByRole('button', { name: /gerar ata/i })
    fireEvent.click(botaoGerar)

    // 1ª ata: 1 entrada no histórico
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: /selecionar ata/i })).toHaveLength(1),
    )

    // gera de novo
    fireEvent.click(screen.getByRole('button', { name: /gerar ata novamente/i }))

    // 2ª ata: o histórico deve crescer para 2
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: /selecionar ata/i })).toHaveLength(2),
    )
  })

  it('gravação com ata legada migra e a nova geração ACRESCENTA (não sobrescreve)', async () => {
    // Reproduz o caso real: a gravação foi salva por um build antigo (campo
    // `summary` único). Ao abrir e gerar de novo, deve virar 2 entradas.
    getRecording.mockResolvedValue({ ...rec, summary: '# Ata antiga' })

    render(<RecordingReview recId="r-1" />)

    // já mostra 1 (a legada migrada)
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: /selecionar ata/i })).toHaveLength(1),
    )

    fireEvent.click(await screen.findByRole('button', { name: /gerar ata novamente/i }))

    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: /selecionar ata/i })).toHaveLength(2),
    )
    // persistiu como histórico (summaries), limpando o campo legado
    const ultimaChamada = patchRecording.mock.calls.at(-1)
    expect(ultimaChamada?.[1]).toHaveProperty('summaries')
    expect(ultimaChamada?.[1].summary).toBeUndefined()
  })
})
