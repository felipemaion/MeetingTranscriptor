import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import SummaryVersions from '../../src/review/SummaryVersions'

const versions = [
  { id: 'a', createdAt: 1700000000000, model: 'sonnet' },
  { id: 'b', createdAt: 1700100000000, model: 'opus' },
]

describe('SummaryVersions', () => {
  it('lista uma entrada por ata', () => {
    render(<SummaryVersions versions={versions} activeId="b" onSelect={() => {}} onDelete={() => {}} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('mostra o modelo de cada ata', () => {
    render(<SummaryVersions versions={versions} activeId="b" onSelect={() => {}} onDelete={() => {}} />)
    expect(screen.getByText(/sonnet/)).toBeInTheDocument()
    expect(screen.getByText(/opus/)).toBeInTheDocument()
  })

  it('marca exatamente a ata ativa com aria-current', () => {
    render(<SummaryVersions versions={versions} activeId="b" onSelect={() => {}} onDelete={() => {}} />)
    const ativos = screen
      .getAllByRole('button', { name: /selecionar ata/i })
      .filter((b) => b.getAttribute('aria-current') === 'true')
    expect(ativos).toHaveLength(1)
  })

  it('clicar numa entrada chama onSelect com o id', () => {
    const onSelect = vi.fn()
    render(<SummaryVersions versions={versions} activeId="b" onSelect={onSelect} onDelete={() => {}} />)
    fireEvent.click(screen.getAllByRole('button', { name: /selecionar ata/i })[0])
    expect(onSelect).toHaveBeenCalledWith('a')
  })

  it('clicar em apagar chama onDelete com o id', () => {
    const onDelete = vi.fn()
    render(<SummaryVersions versions={versions} activeId="b" onSelect={() => {}} onDelete={onDelete} />)
    fireEvent.click(screen.getAllByRole('button', { name: /apagar ata/i })[1])
    expect(onDelete).toHaveBeenCalledWith('b')
  })

  it('sem atas não renderiza nada', () => {
    const { container } = render(
      <SummaryVersions versions={[]} activeId={null} onSelect={() => {}} onDelete={() => {}} />,
    )
    expect(container).toBeEmptyDOMElement()
  })
})
