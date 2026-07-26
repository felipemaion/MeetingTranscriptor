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

describe('CollapsibleSection — ações no título', () => {
  it('renderiza as ações no header e clicá-las não recolhe a seção', () => {
    render(
      <CollapsibleSection
        title="Transcrição"
        actions={<button>Exportar TXT</button>}
      >
        <p>conteúdo</p>
      </CollapsibleSection>,
    )
    const acao = screen.getByRole('button', { name: 'Exportar TXT' })
    expect(acao).toBeInTheDocument()
    fireEvent.click(acao)
    // a seção continua aberta (a ação não é o toggle)
    expect(screen.getByText('conteúdo')).toBeVisible()
  })
})
