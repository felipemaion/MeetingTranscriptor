import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import TranscriptView from '../../src/review/TranscriptView'
import type { Segment } from '../../src/review/types'

const segments: Segment[] = [
  { id: 0, start: 0,    end: 2,    text: 'Boa tarde.',   speaker: 'SPEAKER_00' },
  { id: 1, start: 2.5,  end: 5,    text: 'Tudo bem?',   speaker: 'SPEAKER_01' },
  { id: 2, start: 5.5,  end: 8,    text: 'Tudo bem!',   speaker: 'SPEAKER_00' },
]

describe('TranscriptView', () => {
  it('renderiza um turno por segmento com label do falante', () => {
    render(<TranscriptView segments={segments} speakerNames={{}} activeSeg={null} onSegClick={() => {}} />)
    expect(screen.getAllByText(/Falante 1:/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Falante 2:/).length).toBeGreaterThan(0)
  })

  it('exibe o texto de cada segmento', () => {
    render(<TranscriptView segments={segments} speakerNames={{}} activeSeg={null} onSegClick={() => {}} />)
    expect(screen.getByText('Boa tarde.')).toBeDefined()
    expect(screen.getByText('Tudo bem?')).toBeDefined()
  })

  it('exibe o timestamp formatado (MM:SS) de cada turno', () => {
    render(<TranscriptView segments={segments} speakerNames={{}} activeSeg={null} onSegClick={() => {}} />)
    expect(screen.getByText('00:00')).toBeDefined()
    expect(screen.getByText('00:02')).toBeDefined()
  })

  it('usa nome customizado se fornecido', () => {
    render(<TranscriptView segments={segments} speakerNames={{ SPEAKER_00: 'Felipe' }} activeSeg={null} onSegClick={() => {}} />)
    expect(screen.getAllByText(/Felipe:/).length).toBeGreaterThan(0)
  })

  it('com speaker null exibe "Desconhecido:"', () => {
    const segs: Segment[] = [{ id: 0, start: 0, end: 1, text: 'Olá', speaker: null }]
    render(<TranscriptView segments={segs} speakerNames={{}} activeSeg={null} onSegClick={() => {}} />)
    expect(screen.getByText(/Desconhecido:/)).toBeDefined()
  })
})
