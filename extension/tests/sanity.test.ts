import { describe, it, expect } from 'vitest'

describe('scaffold', () => {
  it('environment is jsdom', () => {
    expect(typeof document).toBe('object')
  })

  it('globals are available', () => {
    expect(typeof window).toBe('object')
  })
})
