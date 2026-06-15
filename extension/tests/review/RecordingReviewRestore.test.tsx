import { render, screen, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import RecordingReview from '../../src/review/RecordingReview'

const getRecording = vi.fn()
const patchRecording = vi.fn().mockResolvedValue(undefined)

vi.mock('../../src/review/storage', () => ({
  getRecording: (...a: unknown[]) => getRecording(...a),
  patchRecording: (...a: unknown[]) => patchRecording(...a),
}))

const recComBase = {
  id: 'r-1',
  title: 'Reunião salva',
  url: 'https://meet.google.com/abc',
  startedAt: 1718200000000,
  durationMs: 60000,
  mimeType: 'audio/webm;codecs=opus',
  blob: new Blob(['audio'], { type: 'audio/webm' }),
}

beforeEach(() => {
  patchRecording.mockClear()
})

describe('RecordingReview — restaurar conteúdo salvo', () => {
  it('mostra a transcrição salva sem o botão Transcrever', async () => {
    getRecording.mockResolvedValue({
      ...recComBase,
      transcript: {
        duration: 60, language: 'pt', speakers: ['SPEAKER_00'],
        segments: [{ id: 0, start: 0, end: 2, text: 'fala salva', speaker: 'SPEAKER_00' }],
      },
    })
    render(<RecordingReview recId="r-1" />)
    await waitFor(() => expect(screen.getByText('fala salva')).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: /^transcrever$/i })).toBeNull()
  })

  it('mostra a ata salva e não re-chama o backend', async () => {
    getRecording.mockResolvedValue({
      ...recComBase,
      transcript: {
        duration: 60, language: 'pt', speakers: ['SPEAKER_00'],
        segments: [{ id: 0, start: 0, end: 2, text: 'fala', speaker: 'SPEAKER_00' }],
      },
      summary: '## Objetivo\n\n- testar a persistência',
    })
    render(<RecordingReview recId="r-1" />)
    await waitFor(() => expect(screen.getByText(/testar a persistência/i)).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: /^gerar ata$/i })).toBeNull()
  })
})
