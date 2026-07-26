import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import SettingsApp from '../../src/settings/SettingsApp'
import { getSettings } from '../../src/shared/settings'

beforeEach(() => {
  localStorage.clear()
  // Evita rede real: mesma resposta serve /api/config e /api/summary/prompt
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ max_jobs: 1, prompt: 'PADRÃO {{TRANSCRICAO}}' }),
  }))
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

  it('mostra o prompt padrão do servidor no campo ao abrir', async () => {
    render(<SettingsApp />)
    await waitFor(() =>
      expect(screen.getByLabelText(/prompt da ata/i)).toHaveValue('PADRÃO {{TRANSCRICAO}}'))
    // Padrão exibido, mas NÃO vira customização: nada enviado no /api/summary
    expect(getSettings().ataPrompt).toBe('')
  })

  it('editar o campo salva como prompt customizado', () => {
    render(<SettingsApp />)
    const campo = screen.getByLabelText(/prompt da ata/i)
    fireEvent.change(campo, { target: { value: 'Resuma tudo.' } })
    expect(getSettings().ataPrompt).toBe('Resuma tudo.')
  })

  it('salva o prompt atual com nome e passa a listá-lo', async () => {
    render(<SettingsApp />)
    fireEvent.change(screen.getByLabelText(/prompt da ata/i), { target: { value: 'Só decisões.' } })
    fireEvent.change(screen.getByLabelText(/nome do prompt/i), { target: { value: 'Executivo' } })
    fireEvent.click(screen.getByRole('button', { name: /salvar prompt/i }))

    expect(getSettings().ataPrompts).toEqual({ Executivo: 'Só decisões.' })
    expect(screen.getByRole('option', { name: 'Executivo' })).toBeInTheDocument()
    expect(screen.getByLabelText(/prompt em uso/i)).toHaveValue('Executivo')
  })

  it('escolher um prompt salvo passa a usá-lo; escolher o padrão limpa', async () => {
    localStorage.setItem('app_settings', JSON.stringify({
      ataPrompts: { Curto: 'Resuma em 3 linhas.' },
    }))
    render(<SettingsApp />)

    const seletor = screen.getByLabelText(/prompt em uso/i)
    fireEvent.change(seletor, { target: { value: 'Curto' } })
    expect(getSettings().ataPrompt).toBe('Resuma em 3 linhas.')
    expect(screen.getByLabelText(/prompt da ata/i)).toHaveValue('Resuma em 3 linhas.')

    fireEvent.change(seletor, { target: { value: '' } })
    expect(getSettings().ataPrompt).toBe('')
    await waitFor(() =>
      expect(screen.getByLabelText(/prompt da ata/i)).toHaveValue('PADRÃO {{TRANSCRICAO}}'))
  })

  it('exclui o prompt salvo em uso e volta ao padrão', () => {
    localStorage.setItem('app_settings', JSON.stringify({
      ataPrompt: 'Resuma em 3 linhas.',
      ataPrompts: { Curto: 'Resuma em 3 linhas.' },
    }))
    render(<SettingsApp />)

    fireEvent.click(screen.getByRole('button', { name: /excluir prompt/i }))
    expect(getSettings().ataPrompts).toEqual({})
    expect(getSettings().ataPrompt).toBe('')
  })

  it('restaura os padrões', () => {
    render(<SettingsApp />)
    fireEvent.change(screen.getByLabelText(/URL do backend/i), { target: { value: 'http://x' } })
    fireEvent.click(screen.getByRole('button', { name: /restaurar padrões/i }))
    expect(getSettings().backendUrl).toBe('http://127.0.0.1:8765')
  })
})
