import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import RecordingReview from '../../src/review/RecordingReview'

const getRecording = vi.fn()
const patchRecording = vi.fn().mockResolvedValue(undefined)
const deleteRecording = vi.fn().mockResolvedValue(undefined)

vi.mock('../../src/review/storage', () => ({
  getRecording: (...a: unknown[]) => getRecording(...a),
  patchRecording: (...a: unknown[]) => patchRecording(...a),
  deleteRecording: (...a: unknown[]) => deleteRecording(...a),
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
  deleteRecording.mockClear()
  getRecording.mockResolvedValue({ ...rec })
})

afterEach(() => { vi.restoreAllMocks() })

async function renderReview(onDeleted = vi.fn()) {
  render(<RecordingReview recId="r-1" onDeleted={onDeleted} />)
  await waitFor(() => expect(screen.getByRole('button', { name: /apagar reunião/i })).toBeInTheDocument())
  return onDeleted
}

describe('RecordingReview — apagar reunião', () => {
  it('não apaga nada se o usuário cancelar a primeira confirmação', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const onDeleted = await renderReview()
    fireEvent.click(screen.getByRole('button', { name: /apagar reunião/i }))
    await Promise.resolve()
    expect(deleteRecording).not.toHaveBeenCalled()
    expect(patchRecording).not.toHaveBeenCalled()
    expect(onDeleted).not.toHaveBeenCalled()
  })

  it('apaga tudo quando confirma reunião E áudio', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true) // ambas as confirmações
    const onDeleted = await renderReview()
    fireEvent.click(screen.getByRole('button', { name: /apagar reunião/i }))
    await waitFor(() => expect(deleteRecording).toHaveBeenCalledWith('r-1'))
    expect(onDeleted).toHaveBeenCalled()
  })

  it('mantém o áudio (só limpa transcrição/ata) quando recusa apagar o áudio', async () => {
    // 1ª confirmação: true (apagar reunião) · 2ª: false (manter áudio)
    vi.spyOn(window, 'confirm').mockReturnValueOnce(true).mockReturnValueOnce(false)
    const onDeleted = await renderReview()
    fireEvent.click(screen.getByRole('button', { name: /apagar reunião/i }))
    await waitFor(() =>
      expect(patchRecording).toHaveBeenCalledWith('r-1', { transcript: undefined, summary: undefined }),
    )
    expect(deleteRecording).not.toHaveBeenCalled()
    expect(onDeleted).toHaveBeenCalled()
  })
})
