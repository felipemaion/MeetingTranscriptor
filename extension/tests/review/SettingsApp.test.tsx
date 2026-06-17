import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, beforeEach } from 'vitest'
import SettingsApp from '../../src/settings/SettingsApp'
import { getSettings } from '../../src/shared/settings'

beforeEach(() => localStorage.clear())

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

  it('restaura os padrões', () => {
    render(<SettingsApp />)
    fireEvent.change(screen.getByLabelText(/URL do backend/i), { target: { value: 'http://x' } })
    fireEvent.click(screen.getByRole('button', { name: /restaurar padrões/i }))
    expect(getSettings().backendUrl).toBe('http://127.0.0.1:8765')
  })
})
