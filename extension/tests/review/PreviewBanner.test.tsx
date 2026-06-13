import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import PreviewBanner from '../../src/review/PreviewBanner'

describe('PreviewBanner', () => {
  it('exibe aviso de preview em modo preview', () => {
    render(<PreviewBanner mode="preview" />)
    expect(screen.getByRole('status')).toBeDefined()
    expect(screen.getByText(/provisório/i)).toBeDefined()
  })

  it('exibe confirmação em modo final', () => {
    render(<PreviewBanner mode="final" />)
    expect(screen.getByText(/diariz/i)).toBeDefined()
  })

  it('não renderiza nada em modo idle', () => {
    const { container } = render(<PreviewBanner mode="idle" />)
    expect(container.firstChild).toBeNull()
  })
})
