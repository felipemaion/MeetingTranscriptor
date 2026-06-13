import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import ReviewApp from '../../src/review/ReviewApp'

vi.mock('../../src/review/useRecording', () => ({
  useRecording: vi.fn().mockReturnValue({
    recording: null,
    audioUrl: null,
    loading: false,
    error: null,
  }),
}))

describe('ReviewApp', () => {
  it('renders the review page root element', () => {
    render(<ReviewApp />)
    expect(screen.getByRole('main')).toBeDefined()
  })
})
