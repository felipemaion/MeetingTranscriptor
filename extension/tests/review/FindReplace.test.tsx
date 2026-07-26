import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import FindReplace from '../../src/review/FindReplace'

// "contar" devolve 2 para qualquer busca não-vazia (mock simples).
const contar = (find: string) => (find ? 2 : 0)

describe('FindReplace', () => {
  it('mostra o nº de ocorrências da busca', () => {
    render(<FindReplace contar={contar} onSubstituirTudo={() => {}} />)
    fireEvent.change(screen.getByLabelText('Localizar'), { target: { value: 'abc' } })
    expect(screen.getByText(/2 ocorrência/i)).toBeInTheDocument()
  })

  it('substituir tudo chama o callback com localizar e substituir', () => {
    const onSubstituirTudo = vi.fn()
    render(<FindReplace contar={contar} onSubstituirTudo={onSubstituirTudo} />)
    fireEvent.change(screen.getByLabelText('Localizar'), { target: { value: 'Felipi' } })
    fireEvent.change(screen.getByLabelText('Substituir por'), { target: { value: 'Felipe' } })
    fireEvent.click(screen.getByRole('button', { name: /substituir tudo/i }))
    expect(onSubstituirTudo).toHaveBeenCalledWith('Felipi', 'Felipe')
  })

  it('o botão fica desabilitado sem busca', () => {
    render(<FindReplace contar={contar} onSubstituirTudo={() => {}} />)
    expect(screen.getByRole('button', { name: /substituir tudo/i })).toBeDisabled()
  })

  it('o botão fica desabilitado quando não há ocorrências', () => {
    render(<FindReplace contar={() => 0} onSubstituirTudo={() => {}} />)
    fireEvent.change(screen.getByLabelText('Localizar'), { target: { value: 'naoexiste' } })
    expect(screen.getByRole('button', { name: /substituir tudo/i })).toBeDisabled()
  })
})
