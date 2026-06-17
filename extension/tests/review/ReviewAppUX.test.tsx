import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import RecordingReview from '../../src/review/RecordingReview'
import * as useTranscribeModule from '../../src/review/useTranscribe'
import * as useSpeakerNamesModule from '../../src/review/useSpeakerNames'

const mockUseRecording = vi.fn()
vi.mock('../../src/review/useRecording', () => ({
  useRecording: (...args: unknown[]) => mockUseRecording(...args),
}))
vi.mock('../../src/review/useTranscribe')
vi.mock('../../src/review/useSpeakerNames', () => ({
  useSpeakerNames: vi.fn().mockReturnValue({ names: {}, rename: vi.fn() }),
}))
vi.mock('../../src/review/useTranscriptState', () => ({
  useTranscriptState: vi.fn().mockReturnValue({
    mode: 'idle', displaySegments: [], speakers: [], addChunk: vi.fn(), setFinal: vi.fn(),
  }),
}))
vi.mock('../../src/review/useAudioSync', () => ({
  useAudioSync: vi.fn().mockReturnValue({ activeSeg: null, seekTo: vi.fn(), onTimeUpdate: vi.fn() }),
}))

const idleTranscribe = {
  status: 'idle' as const, progress: 0, stage: null, jobId: null, result: null, error: null,
  transcribe: vi.fn(), resume: vi.fn().mockResolvedValue(true),
}

beforeEach(() => {
  vi.mocked(useTranscribeModule.useTranscribe).mockReturnValue(idleTranscribe)
})

const recording = {
  id: 'r1', title: 'Reunião Teste', url: 'https://meet.google.com/abc',
  startedAt: 1718200000000, durationMs: 60000,
  mimeType: 'audio/webm', blob: new Blob(['x'], { type: 'audio/webm' }),
}

describe('RecordingReview — estado carregando', () => {
  beforeEach(() => {
    mockUseRecording.mockReturnValue({ recording: null, audioUrl: null, loading: true, error: null })
  })

  it('exibe indicador com aria-busy=true', () => {
    render(<RecordingReview recId="r1" />)
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull()
  })

  it('exibe elemento com role=status', () => {
    render(<RecordingReview recId="r1" />)
    expect(screen.getByRole('status')).toBeDefined()
  })

  it('exibe texto visível "Carregando"', () => {
    render(<RecordingReview recId="r1" />)
    expect(screen.getByText(/carregando/i)).toBeDefined()
  })
})

describe('RecordingReview — estado de erro de carregamento', () => {
  it('exibe mensagem de erro com role=alert', () => {
    mockUseRecording.mockReturnValue({ recording: null, audioUrl: null, loading: false, error: 'Falha ao ler IndexedDB' })
    render(<RecordingReview recId="r1" />)
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toMatch(/falha ao ler indexeddb/i)
  })
})

describe('RecordingReview — estado vazio (gravação não encontrada)', () => {
  it('exibe mensagem de gravação não encontrada com role=alert', () => {
    mockUseRecording.mockReturnValue({ recording: null, audioUrl: null, loading: false, error: null })
    render(<RecordingReview recId="r1" />)
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toMatch(/gravação não encontrada/i)
  })
})

describe('RecordingReview — acessibilidade básica', () => {
  beforeEach(() => {
    mockUseRecording.mockReturnValue({ recording, audioUrl: 'blob:fake', loading: false, error: null })
  })

  it('player de áudio tem aria-label', () => {
    render(<RecordingReview recId="r1" />)
    const audio = screen.getByTestId('audio-player')
    expect(audio.getAttribute('aria-label')).toBeTruthy()
  })

  it('botão Transcrever tem texto acessível', () => {
    render(<RecordingReview recId="r1" />)
    const btn = screen.getByRole('button', { name: /transcrever/i })
    expect(btn).toBeDefined()
  })

  it('erro de transcrição exibe com role=alert', () => {
    vi.mocked(useTranscribeModule.useTranscribe).mockReturnValue({
      ...idleTranscribe, status: 'idle', error: 'Erro de rede',
    })
    render(<RecordingReview recId="r1" />)
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toMatch(/erro de rede/i)
  })

  it('barra de progresso tem aria-label quando transcrição roda', () => {
    vi.mocked(useTranscribeModule.useTranscribe).mockReturnValue({
      ...idleTranscribe, status: 'running', progress: 0.5, stage: 'diarize',
    })
    render(<RecordingReview recId="r1" />)
    const progress = document.querySelector('progress')
    expect(progress?.getAttribute('aria-label')).toBeTruthy()
  })

  it('region de progresso tem aria-live=polite', () => {
    vi.mocked(useTranscribeModule.useTranscribe).mockReturnValue({
      ...idleTranscribe, status: 'running', progress: 0.3, stage: 'transcribe',
    })
    render(<RecordingReview recId="r1" />)
    const progressDiv = document.querySelector('.progress')
    expect(progressDiv?.getAttribute('aria-live')).toBe('polite')
  })

  it('useSpeakerNames é chamado com o recId correto (U12)', () => {
    render(<RecordingReview recId="specific-rec-id" />)
    expect(vi.mocked(useSpeakerNamesModule.useSpeakerNames)).toHaveBeenCalledWith('specific-rec-id')
  })
})
