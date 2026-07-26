import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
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

  it('não exibe rótulo quando o mesmo falante continua', () => {
    const segs: Segment[] = [
      { id: 0, start: 0, end: 2, text: 'Boa tarde.', speaker: 'SPEAKER_00' },
      { id: 1, start: 2, end: 4, text: 'Vamos começar.', speaker: 'SPEAKER_00' },
    ]
    render(<TranscriptView segments={segs} speakerNames={{}} activeSeg={null} onSegClick={() => {}} />)
    // Falante 1 aparece só uma vez (primeiro segmento), o segundo não tem rótulo
    expect(screen.getAllByText(/Falante 1:/).length).toBe(1)
  })

  it('exibe rótulo quando o falante muda', () => {
    const segs: Segment[] = [
      { id: 0, start: 0, end: 2, text: 'Pergunta.', speaker: 'SPEAKER_00' },
      { id: 1, start: 2, end: 4, text: 'Resposta.', speaker: 'SPEAKER_01' },
      { id: 2, start: 4, end: 6, text: 'Continuação.', speaker: 'SPEAKER_00' },
    ]
    render(<TranscriptView segments={segs} speakerNames={{}} activeSeg={null} onSegClick={() => {}} />)
    expect(screen.getAllByText(/Falante 1:/).length).toBe(2)
    expect(screen.getAllByText(/Falante 2:/).length).toBe(1)
  })

  it('aplica classe "active" no segmento ativo', () => {
    render(<TranscriptView segments={segments} speakerNames={{}} activeSeg={1} onSegClick={() => {}} />)
    const lines = document.querySelectorAll('.transcript-line.active')
    expect(lines.length).toBe(1)
  })

  it('chama onSegClick ao clicar numa linha', () => {
    const onClick = vi.fn()
    render(<TranscriptView segments={segments} speakerNames={{}} activeSeg={null} onSegClick={onClick} />)
    const line = document.querySelector('.transcript-line')!
    line.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(onClick).toHaveBeenCalledWith(segments[0])
  })
})

describe('TranscriptView — edição inline do trecho', () => {
  it('com onEditText, editar um trecho pausa o áudio e salva no blur', () => {
    const onEditText = vi.fn()
    const onEditStart = vi.fn()
    render(
      <TranscriptView
        segments={segments}
        speakerNames={{}}
        activeSeg={null}
        onSegClick={() => {}}
        onEditText={onEditText}
        onEditStart={onEditStart}
      />,
    )
    fireEvent.click(screen.getByText('Boa tarde.'))
    expect(onEditStart).toHaveBeenCalled() // pausou o áudio
    const ta = screen.getByRole('textbox', { name: /editar trecho/i })
    fireEvent.change(ta, { target: { value: 'Boa tarde a todos.' } })
    fireEvent.blur(ta)
    expect(onEditText).toHaveBeenCalledWith(0, 'Boa tarde a todos.')
  })

  it('sem onEditText o texto não é editável (span simples)', () => {
    render(<TranscriptView segments={segments} speakerNames={{}} activeSeg={null} onSegClick={() => {}} />)
    fireEvent.click(screen.getByText('Boa tarde.'))
    expect(screen.queryByRole('textbox', { name: /editar trecho/i })).toBeNull()
  })
})
