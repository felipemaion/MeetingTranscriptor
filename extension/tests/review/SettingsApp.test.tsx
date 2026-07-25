import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import SettingsApp from '../../src/settings/SettingsApp'
import { getSettings } from '../../src/shared/settings'

beforeEach(() => {
  localStorage.clear()
  // /api/config (MAX_JOBS) — evita rede real nos testes
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ max_jobs: 1 }) }))
})

describe('SettingsApp', () => {
  it('mostra os campos configuráveis', () => {
    render(<SettingsApp />)
    expect(screen.getByLabelText(/URL do backend/i)).toBeInTheDocument()
    expect(screen.getByText(/Modelo da ata/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/ganho do microfone/i)).toBeInTheDocument()
  })

  it('salva alterações automaticamente', () => {
    render(<SettingsApp />)
    const url = screen.getByLabelText(/URL do backend/i)
    fireEvent.change(url, { target: { value: 'http://192.168.0.10:8765' } })
    expect(getSettings().backendUrl).toBe('http://192.168.0.10:8765')
  })

  it('carrega o MAX_JOBS do backend e envia POST ao alterar', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ max_jobs: 1 }) }) // GET inicial
      .mockResolvedValueOnce({ ok: true, json: async () => ({ max_jobs: 2 }) }) // POST
    vi.stubGlobal('fetch', fetchMock)

    render(<SettingsApp />)
    const field = screen.getByLabelText(/transcrições em paralelo/i)
    await waitFor(() => expect(field).toHaveValue(1))

    fireEvent.change(field, { target: { value: '2' } })
    await waitFor(() => {
      const post = fetchMock.mock.calls.find((c) => c[1]?.method === 'POST')
      expect(post).toBeTruthy()
      expect(JSON.parse(post![1].body)).toEqual({ max_jobs: 2 })
    })
  })

  it('mostra o alerta de recursos do MAX_JOBS', () => {
    render(<SettingsApp />)
    expect(screen.getByText(/pesado \(CPU \+ RAM\)/i)).toBeInTheDocument()
  })

  it('salva o prompt da ata customizado', () => {
    render(<SettingsApp />)
    const campo = screen.getByLabelText(/prompt da ata/i)
    fireEvent.change(campo, { target: { value: 'Resuma tudo.' } })
    expect(getSettings().ataPrompt).toBe('Resuma tudo.')
  })

  it('carrega o prompt padrão do backend para edição', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ max_jobs: 1 }) }) // GET /api/config
      .mockResolvedValueOnce({ ok: true, json: async () => ({ prompt: 'PADRÃO {{TRANSCRICAO}}' }) })
    vi.stubGlobal('fetch', fetchMock)

    render(<SettingsApp />)
    fireEvent.click(screen.getByRole('button', { name: /carregar padrão/i }))

    await waitFor(() => expect(screen.getByLabelText(/prompt da ata/i)).toHaveValue('PADRÃO {{TRANSCRICAO}}'))
    expect(getSettings().ataPrompt).toBe('PADRÃO {{TRANSCRICAO}}')
    expect(fetchMock.mock.calls.some((c) => String(c[0]).endsWith('/api/summary/prompt'))).toBe(true)
  })

  it('restaura os padrões', () => {
    render(<SettingsApp />)
    fireEvent.change(screen.getByLabelText(/URL do backend/i), { target: { value: 'http://x' } })
    fireEvent.click(screen.getByRole('button', { name: /restaurar padrões/i }))
    expect(getSettings().backendUrl).toBe('http://127.0.0.1:8765')
  })
})
