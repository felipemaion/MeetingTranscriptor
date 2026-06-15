import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import MinutesView from '../../src/review/MinutesView'

const md = '# Ata\n\nTexto da reunião.\n\n- Item 1\n- Item 2'

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('MinutesView', () => {
  it('renderiza um heading H1 a partir do markdown', () => {
    render(<MinutesView markdown={md} />)
    expect(screen.getByRole('heading', { level: 1 })).toBeDefined()
  })

  it('renderiza lista a partir do markdown', () => {
    render(<MinutesView markdown={md} />)
    expect(screen.getByRole('list')).toBeDefined()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('botão Copiar chama navigator.clipboard.writeText com o markdown original', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    render(<MinutesView markdown={md} />)
    fireEvent.click(screen.getByRole('button', { name: /copiar/i }))
    expect(writeText).toHaveBeenCalledWith(md)
  })

  it('botão Baixar .md faz download com conteúdo markdown', () => {
    const click = vi.fn()
    const createObjectURL = vi.fn().mockReturnValue('blob:fake')
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL: vi.fn() })
    const origCreate = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'a') return { href: '', download: '', click } as unknown as HTMLAnchorElement
      return origCreate(tag as 'div')
    })

    render(<MinutesView markdown={md} />)
    fireEvent.click(screen.getByRole('button', { name: /\.md/i }))
    expect(click).toHaveBeenCalled()
  })

  it('botão Baixar .html faz download com HTML gerado', () => {
    const click = vi.fn()
    const createObjectURL = vi.fn().mockReturnValue('blob:fake')
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL: vi.fn() })
    const origCreate = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'a') return { href: '', download: '', click } as unknown as HTMLAnchorElement
      return origCreate(tag as 'div')
    })

    render(<MinutesView markdown={md} />)
    fireEvent.click(screen.getByRole('button', { name: /\.html/i }))
    expect(click).toHaveBeenCalled()
    expect(createObjectURL).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'text/html' })
    )
  })

  it('botão PDF chama window.print()', () => {
    const print = vi.fn()
    vi.stubGlobal('print', print)

    render(<MinutesView markdown={md} />)
    fireEvent.click(screen.getByRole('button', { name: /pdf/i }))
    expect(print).toHaveBeenCalled()
  })

  it('exibe o conteúdo da seção com aria-label', () => {
    render(<MinutesView markdown={md} />)
    expect(screen.getByRole('region', { name: /ata/i })).toBeDefined()
  })
})
