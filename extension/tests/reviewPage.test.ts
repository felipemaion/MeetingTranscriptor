import { describe, it, expect } from 'vitest'
import { buildReviewUrl } from '../src/background/reviewPage'

describe('buildReviewUrl', () => {
  it('inclui o id da gravação na query string', () => {
    const url = buildReviewUrl('ext-id-123', 'rec-456')
    expect(url).toContain('rec=rec-456')
  })

  it('aponta para o HTML correto', () => {
    const url = buildReviewUrl('ext-id-123', 'rec-456')
    expect(url).toContain('chrome-extension://ext-id-123/src/review/index.html')
  })
})
