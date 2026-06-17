import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import RecordingsSidebar from '../../src/review/RecordingsSidebar'

const mockRecs = [
  {
    id: 'rec-1', title: 'Reunião de sexta',
    url: 'https://meet.google.com/aaa',
    startedAt: 1718200000000, durationMs: 3600000, mimeType: 'audio/webm',
  },
  {
    id: 'rec-2', title: 'Daily Standup',
    url: 'https://meet.google.com/bbb',
    startedAt: 1718100000000, durationMs: 900000, mimeType: 'audio/webm',
  },
]

const mockListRecordings = vi.fn()

vi.mock('../../src/review/storage', () => ({
  listRecordings: (...args: unknown[]) => mockListRecordings(...args),
}))

beforeEach(() => {
  mockListRecordings.mockResolvedValue(mockRecs)
  // useActiveJobs faz fetch('/api/jobs'); evita rede real nos testes
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ jobs: [] }) }))
})

describe('RecordingsSidebar', () => {
  it('lista as gravações do storage', async () => {
    render(<RecordingsSidebar selectedId={null} onSelect={() => {}} />)
    await waitFor(() => {
      expect(screen.getByText('Reunião de sexta')).toBeDefined()
      expect(screen.getByText('Daily Standup')).toBeDefined()
    })
  })

  it('exibe duração formatada (M:SS)', async () => {
    render(<RecordingsSidebar selectedId={null} onSelect={() => {}} />)
    await waitFor(() => {
      expect(screen.getByText(/60:00/)).toBeDefined()
      expect(screen.getByText(/15:00/)).toBeDefined()
    })
  })

  it('clicar numa gravação chama onSelect com o id', async () => {
    const onSelect = vi.fn()
    render(<RecordingsSidebar selectedId={null} onSelect={onSelect} />)
    await waitFor(() => expect(screen.getByText('Reunião de sexta')).toBeDefined())
    fireEvent.click(screen.getByText('Reunião de sexta'))
    expect(onSelect).toHaveBeenCalledWith('rec-1')
  })

  it('marca a gravação selecionada com classe "selected"', async () => {
    render(<RecordingsSidebar selectedId="rec-2" onSelect={() => {}} />)
    await waitFor(() => expect(screen.getByText('Daily Standup')).toBeDefined())
    const items = document.querySelectorAll('li.selected')
    expect(items.length).toBe(1)
    expect(items[0].querySelector('.rec-title')?.textContent).toBe('Daily Standup')
  })

  it('mostra estado de carregamento', () => {
    mockListRecordings.mockReturnValue(new Promise(() => {}))
    render(<RecordingsSidebar selectedId={null} onSelect={() => {}} />)
    expect(screen.getByText(/Carregando/)).toBeDefined()
  })

  it('mostra erro se listagem falhar', async () => {
    mockListRecordings.mockRejectedValue(new Error('IndexedDB bloqueado'))
    render(<RecordingsSidebar selectedId={null} onSelect={() => {}} />)
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeDefined()
      expect(screen.getByText(/IndexedDB bloqueado/)).toBeDefined()
    })
  })

  it('mostra mensagem quando não há gravações', async () => {
    mockListRecordings.mockResolvedValue([])
    render(<RecordingsSidebar selectedId={null} onSelect={() => {}} />)
    await waitFor(() => {
      expect(screen.getByText(/Nenhuma gravação/)).toBeDefined()
    })
  })
})
