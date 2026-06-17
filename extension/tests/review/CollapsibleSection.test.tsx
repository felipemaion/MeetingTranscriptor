import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import CollapsibleSection from '../../src/review/CollapsibleSection'

describe('CollapsibleSection', () => {
  it('mostra o conteúdo por padrão e recolhe/expande ao clicar', () => {
    render(<CollapsibleSection title="Transcrição"><p>conteúdo</p></CollapsibleSection>)
    const body = screen.getByText('conteúdo')
    const header = screen.getByRole('button', { name: /transcrição/i })

    expect(body).toBeVisible()
    expect(header).toHaveAttribute('aria-expanded', 'true')

    fireEvent.click(header)
    expect(body).not.toBeVisible()
    expect(header).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(header)
    expect(body).toBeVisible()
  })

  it('inicia recolhido com defaultOpen=false', () => {
    render(<CollapsibleSection title="Ata" defaultOpen={false}><p>oi</p></CollapsibleSection>)
    expect(screen.getByText('oi')).not.toBeVisible()
  })

  it('aplica a className extra na seção', () => {
    const { container } = render(
      <CollapsibleSection title="Ata" className="ata-section"><p>x</p></CollapsibleSection>,
    )
    expect(container.querySelector('.collapsible.ata-section')).not.toBeNull()
  })
})
