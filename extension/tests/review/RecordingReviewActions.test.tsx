import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import RecordingReview from '../../src/review/RecordingReview'

const getRecording = vi.fn()
const patchRecording = vi.fn().mockResolvedValue(undefined)

vi.mock('../../src/review/storage', () => ({
  getRecording: (...a: unknown[]) => getRecording(...a),
  patchRecording: (...a: unknown[]) => patchRecording(...a),
}))

const rec = {
  id: 'r-1',
  title: 'Reunião salva',
  url: 'https://meet.google.com/abc',
  startedAt: 1718200000000,
  durationMs: 60000,
  mimeType: 'audio/webm;codecs=opus',
  blob: new Blob(['audio'], { type: 'audio/webm' }),
}

beforeEach(() => {
  patchRecording.mockClear()
  getRecording.mockResolvedValue({ ...rec })
})

describe('RecordingReview — renomear e baixar áudio', () => {
  it('renomear persiste o novo título e notifica o pai', async () => {
    const onChanged = vi.fn()
    render(<RecordingReview recId="r-1" onChanged={onChanged} />)
    await waitFor(() => expect(screen.getByRole('button', { name: /renomear/i })).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /renomear/i }))
    const input = screen.getByRole('textbox', { name: /editar título/i })
    fireEvent.change(input, { target: { value: 'Novo nome' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(patchRecording).toHaveBeenCalledWith('r-1', { title: 'Novo nome' })
    expect(onChanged).toHaveBeenCalled()
  })

  it('baixar áudio cria um link com o blob da gravação', async () => {
    const createSpy = vi.spyOn(URL, 'createObjectURL')
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    render(<RecordingReview recId="r-1" />)
    await waitFor(() => expect(screen.getByRole('button', { name: /baixar áudio/i })).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /baixar áudio/i }))
    expect(createSpy).toHaveBeenCalled()
    expect(clickSpy).toHaveBeenCalled()
    createSpy.mockRestore()
    clickSpy.mockRestore()
  })
})
