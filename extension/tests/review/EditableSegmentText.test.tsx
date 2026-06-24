import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import EditableSegmentText from '../../src/review/EditableSegmentText'

describe('EditableSegmentText', () => {
  it('mostra o texto e um affordance de edição', () => {
    render(<EditableSegmentText value="olá mundo" onSave={() => {}} />)
    expect(screen.getByText('olá mundo')).toBeInTheDocument()
  })

  it('ao entrar em edição vira textarea e pausa o áudio (onEditStart)', () => {
    const onEditStart = vi.fn()
    render(<EditableSegmentText value="olá" onSave={() => {}} onEditStart={onEditStart} />)
    fireEvent.click(screen.getByText('olá'))
    expect(onEditStart).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('textbox', { name: /editar trecho/i })).toBeInTheDocument()
  })

  it('salva ao sair do campo (blur) quando o texto mudou', () => {
    const onSave = vi.fn()
    render(<EditableSegmentText value="olá" onSave={onSave} />)
    fireEvent.click(screen.getByText('olá'))
    const ta = screen.getByRole('textbox', { name: /editar trecho/i })
    fireEvent.change(ta, { target: { value: 'olá mundo' } })
    fireEvent.blur(ta)
    expect(onSave).toHaveBeenCalledWith('olá mundo')
  })

  it('não salva no blur se o texto não mudou', () => {
    const onSave = vi.fn()
    render(<EditableSegmentText value="olá" onSave={onSave} />)
    fireEvent.click(screen.getByText('olá'))
    fireEvent.blur(screen.getByRole('textbox', { name: /editar trecho/i }))
    expect(onSave).not.toHaveBeenCalled()
  })

  it('Escape cancela sem salvar', () => {
    const onSave = vi.fn()
    render(<EditableSegmentText value="olá" onSave={onSave} />)
    fireEvent.click(screen.getByText('olá'))
    const ta = screen.getByRole('textbox', { name: /editar trecho/i })
    fireEvent.change(ta, { target: { value: 'descartar' } })
    fireEvent.keyDown(ta, { key: 'Escape' })
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByText('olá')).toBeInTheDocument()
  })

  it('não salva texto vazio', () => {
    const onSave = vi.fn()
    render(<EditableSegmentText value="olá" onSave={onSave} />)
    fireEvent.click(screen.getByText('olá'))
    const ta = screen.getByRole('textbox', { name: /editar trecho/i })
    fireEvent.change(ta, { target: { value: '   ' } })
    fireEvent.blur(ta)
    expect(onSave).not.toHaveBeenCalled()
  })
})
