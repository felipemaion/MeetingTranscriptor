import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import ReviewApp from '../../src/review/ReviewApp'
import * as useTranscribeModule from '../../src/review/useTranscribe'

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
  status: 'idle' as const, progress: 0, stage: null, result: null, error: null, transcribe: vi.fn(),
}

beforeEach(() => {
  vi.mocked(useTranscribeModule.useTranscribe).mockReturnValue(idleTranscribe)
})

const recording = {
  id: 'r1', title: 'Reunião Teste', url: 'https://meet.google.com/abc',
  startedAt: 1718200000000, durationMs: 60000,
  mimeType: 'audio/webm', blob: new Blob(['x'], { type: 'audio/webm' }),
}

describe('ReviewApp — estado carregando', () => {
  beforeEach(() => {
    mockUseRecording.mockReturnValue({ recording: null, audioUrl: null, loading: true, error: null })
  })

  it('exibe indicador com aria-busy=true no main', () => {
    render(<ReviewApp />)
    const main = screen.getByRole('main')
    expect(main.getAttribute('aria-busy')).toBe('true')
  })

  it('exibe elemento com role=status', () => {
    render(<ReviewApp />)
    expect(screen.getByRole('status')).toBeDefined()
  })

  it('exibe texto visível "Carregando"', () => {
    render(<ReviewApp />)
    expect(screen.getByText(/carregando/i)).toBeDefined()
  })
})

describe('ReviewApp — estado de erro de carregamento', () => {
  it('exibe mensagem de erro com role=alert', () => {
    mockUseRecording.mockReturnValue({ recording: null, audioUrl: null, loading: false, error: 'Falha ao ler IndexedDB' })
    render(<ReviewApp />)
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toMatch(/falha ao ler indexeddb/i)
  })
})

describe('ReviewApp — estado vazio (gravação não encontrada)', () => {
  it('exibe mensagem de gravação não encontrada com role=alert', () => {
    mockUseRecording.mockReturnValue({ recording: null, audioUrl: null, loading: false, error: null })
    render(<ReviewApp />)
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toMatch(/gravação não encontrada/i)
  })
})

describe('ReviewApp — acessibilidade básica', () => {
  beforeEach(() => {
    mockUseRecording.mockReturnValue({ recording, audioUrl: 'blob:fake', loading: false, error: null })
  })

  it('player de áudio tem aria-label', () => {
    render(<ReviewApp />)
    const audio = screen.getByTestId('audio-player')
    expect(audio.getAttribute('aria-label')).toBeTruthy()
  })

  it('botão Transcrever tem texto acessível', () => {
    render(<ReviewApp />)
    const btn = screen.getByRole('button', { name: /transcrever/i })
    expect(btn).toBeDefined()
  })

  it('erro de transcrição exibe com role=alert', () => {
    vi.mocked(useTranscribeModule.useTranscribe).mockReturnValue({
      ...idleTranscribe, status: 'idle', error: 'Erro de rede',
    })
    render(<ReviewApp />)
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toMatch(/erro de rede/i)
  })

  it('barra de progresso tem aria-label quando transcrição roda', () => {
    vi.mocked(useTranscribeModule.useTranscribe).mockReturnValue({
      ...idleTranscribe, status: 'running', progress: 0.5, stage: 'diarize',
    })
    render(<ReviewApp />)
    const progress = document.querySelector('progress')
    expect(progress?.getAttribute('aria-label')).toBeTruthy()
  })

  it('region de progresso tem aria-live=polite', () => {
    vi.mocked(useTranscribeModule.useTranscribe).mockReturnValue({
      ...idleTranscribe, status: 'running', progress: 0.3, stage: 'transcribe',
    })
    render(<ReviewApp />)
    const progressDiv = document.querySelector('.progress')
    expect(progressDiv?.getAttribute('aria-live')).toBe('polite')
  })
})
