import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import ReviewApp from '../../src/review/ReviewApp'

const mockListRecordings = vi.fn()

vi.mock('../../src/review/storage', () => ({
  listRecordings: (...args: unknown[]) => mockListRecordings(...args),
  getRecording: vi.fn().mockResolvedValue(null),
}))

beforeEach(() => {
  mockListRecordings.mockResolvedValue([
    {
      id: 'rec-1', title: 'Reunião A',
      url: 'https://meet.google.com/aaa',
      startedAt: 1718200000000, durationMs: 60000, mimeType: 'audio/webm',
    },
  ])
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ jobs: [] }) }))
})

describe('ReviewApp', () => {
  it('renderiza o elemento main', () => {
    render(<ReviewApp />)
    expect(screen.getByRole('main')).toBeDefined()
  })

  it('renderiza a sidebar de gravações', async () => {
    render(<ReviewApp />)
    await waitFor(() => {
      expect(screen.getByRole('navigation', { name: /gravações/i })).toBeDefined()
    })
  })

  it('mostra mensagem inicial quando nenhuma gravação está selecionada', async () => {
    render(<ReviewApp />)
    await waitFor(() => {
      expect(screen.getByText(/selecione uma gravação/i)).toBeDefined()
    })
  })

  it('ao clicar numa gravação da sidebar, exibe RecordingReview', async () => {
    render(<ReviewApp />)
    await waitFor(() => expect(screen.getByText('Reunião A')).toBeDefined())
    fireEvent.click(screen.getByText('Reunião A'))
    // RecordingReview monta e tenta carregar a gravação
    await waitFor(() => {
      // getRecording retorna null → mostra "Gravação não encontrada"
      expect(screen.getByRole('alert')).toBeDefined()
    })
  })
})
