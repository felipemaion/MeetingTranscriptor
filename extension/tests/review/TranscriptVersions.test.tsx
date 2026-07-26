import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import TranscriptVersions from '../../src/review/TranscriptVersions'

const versions = [
  { id: 'a', createdAt: 1700000000000 },
  { id: 'b', createdAt: 1700100000000 },
]

describe('TranscriptVersions', () => {
  it('lista uma entrada por transcrição', () => {
    render(
      <TranscriptVersions versions={versions} activeId="b" onSelect={() => {}} onDelete={() => {}} />,
    )
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('marca exatamente a transcrição ativa com aria-current', () => {
    render(
      <TranscriptVersions versions={versions} activeId="b" onSelect={() => {}} onDelete={() => {}} />,
    )
    const ativos = screen
      .getAllByRole('button', { name: /selecionar transcrição/i })
      .filter((b) => b.getAttribute('aria-current') === 'true')
    expect(ativos).toHaveLength(1)
  })

  it('clicar numa entrada chama onSelect com o id', () => {
    const onSelect = vi.fn()
    render(
      <TranscriptVersions versions={versions} activeId="b" onSelect={onSelect} onDelete={() => {}} />,
    )
    fireEvent.click(screen.getAllByRole('button', { name: /selecionar transcrição/i })[0])
    expect(onSelect).toHaveBeenCalledWith('a')
  })

  it('clicar em apagar chama onDelete com o id', () => {
    const onDelete = vi.fn()
    render(
      <TranscriptVersions versions={versions} activeId="b" onSelect={() => {}} onDelete={onDelete} />,
    )
    fireEvent.click(screen.getAllByRole('button', { name: /apagar transcrição/i })[1])
    expect(onDelete).toHaveBeenCalledWith('b')
  })

  it('mostra o botão de apagar mesmo com uma única transcrição', () => {
    render(
      <TranscriptVersions
        versions={[{ id: 'a', createdAt: 1700000000000 }]}
        activeId="a"
        onSelect={() => {}}
        onDelete={() => {}}
      />,
    )
    expect(screen.getByRole('button', { name: /apagar transcrição/i })).toBeInTheDocument()
  })

  it('sem transcrições não renderiza nada', () => {
    const { container } = render(
      <TranscriptVersions versions={[]} activeId={null} onSelect={() => {}} onDelete={() => {}} />,
    )
    expect(container).toBeEmptyDOMElement()
  })
})
