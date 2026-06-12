import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import ReviewApp from '../../src/review/ReviewApp'

describe('ReviewApp', () => {
  it('renders the review page root element', () => {
    render(<ReviewApp />)
    expect(screen.getByRole('main')).toBeDefined()
  })
})
