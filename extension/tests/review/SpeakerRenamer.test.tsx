import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import SpeakerRenamer from '../../src/review/SpeakerRenamer'

describe('SpeakerRenamer', () => {
  it('exibe campo com nome atual', () => {
    render(<SpeakerRenamer speakerId="SPEAKER_00" currentName="Felipe" onRename={() => {}} />)
    const input = screen.getByDisplayValue('Felipe')
    expect(input).toBeDefined()
  })

  it('chama onRename ao pressionar Enter', () => {
    const onRename = vi.fn()
    render(<SpeakerRenamer speakerId="SPEAKER_00" currentName="Felipe" onRename={onRename} />)
    const input = screen.getByDisplayValue('Felipe')
    fireEvent.change(input, { target: { value: 'Ana' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onRename).toHaveBeenCalledWith('SPEAKER_00', 'Ana')
  })

  it('chama onRename ao perder foco (blur)', () => {
    const onRename = vi.fn()
    render(<SpeakerRenamer speakerId="SPEAKER_00" currentName="Felipe" onRename={onRename} />)
    const input = screen.getByDisplayValue('Felipe')
    fireEvent.change(input, { target: { value: 'Maria' } })
    fireEvent.blur(input)
    expect(onRename).toHaveBeenCalledWith('SPEAKER_00', 'Maria')
  })
})
