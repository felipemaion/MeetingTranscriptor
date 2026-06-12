import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import SpeakerCount from '../../src/review/SpeakerCount'

describe('SpeakerCount', () => {
  it('exibe "2 falantes detectados" quando há 2 falantes únicos', () => {
    render(<SpeakerCount speakers={['SPEAKER_00', 'SPEAKER_01']} />)
    expect(screen.getByText('2 falantes detectados')).toBeDefined()
  })

  it('exibe "1 falante detectado" (singular)', () => {
    render(<SpeakerCount speakers={['SPEAKER_00']} />)
    expect(screen.getByText('1 falante detectado')).toBeDefined()
  })

  it('não exibe nada quando lista é vazia', () => {
    const { container } = render(<SpeakerCount speakers={[]} />)
    expect(container.firstChild).toBeNull()
  })
})
