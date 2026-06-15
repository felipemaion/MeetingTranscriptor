import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import EditableTitle from '../../src/review/EditableTitle'

describe('EditableTitle', () => {
  it('mostra o valor e entra em edição ao clicar', () => {
    render(<EditableTitle value="Reunião A" onSave={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /renomear/i }))
    expect(screen.getByRole('textbox', { name: /editar título/i })).toHaveValue('Reunião A')
  })

  it('salva com Enter quando o texto muda', () => {
    const onSave = vi.fn()
    render(<EditableTitle value="Reunião A" onSave={onSave} />)
    fireEvent.click(screen.getByRole('button', { name: /renomear/i }))
    const input = screen.getByRole('textbox', { name: /editar título/i })
    fireEvent.change(input, { target: { value: 'Planejamento Q3' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onSave).toHaveBeenCalledWith('Planejamento Q3')
  })

  it('não salva quando o texto não muda', () => {
    const onSave = vi.fn()
    render(<EditableTitle value="Reunião A" onSave={onSave} />)
    fireEvent.click(screen.getByRole('button', { name: /renomear/i }))
    const input = screen.getByRole('textbox', { name: /editar título/i })
    fireEvent.blur(input)
    expect(onSave).not.toHaveBeenCalled()
  })

  it('cancela com Esc sem salvar', () => {
    const onSave = vi.fn()
    render(<EditableTitle value="Reunião A" onSave={onSave} />)
    fireEvent.click(screen.getByRole('button', { name: /renomear/i }))
    const input = screen.getByRole('textbox', { name: /editar título/i })
    fireEvent.change(input, { target: { value: 'descartar' } })
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /renomear/i })).toBeInTheDocument()
  })
})
