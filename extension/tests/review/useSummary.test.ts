import { renderHook, act, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useSummary } from '../../src/review/useSummary'

const API = 'http://127.0.0.1:8765'

beforeEach(() => {
  vi.restoreAllMocks()
})

const segments = [
  { id: 0, start: 0, end: 2, text: 'Olá pessoal.', speaker: 'SPEAKER_00' },
  { id: 1, start: 2, end: 5, text: 'Tudo bem?', speaker: 'SPEAKER_01' },
  { id: 2, start: 5, end: 8, text: 'Sim, vamos começar.', speaker: 'SPEAKER_00' },
]
const names = { SPEAKER_00: 'Felipe', SPEAKER_01: 'Ana' }

describe('useSummary', () => {
  it('inicia em idle', () => {
    const { result } = renderHook(() => useSummary())
    expect(result.current.status).toBe('idle')
    expect(result.current.markdown).toBeNull()
    expect(result.current.error).toBeNull()
  })

  it('chama POST /api/summary com transcript correto', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ markdown: '# Ata' }),
    }))

    const { result } = renderHook(() => useSummary())
    act(() => { result.current.generate(segments, names) })

    await waitFor(() => expect(result.current.status).toBe('done'))

    const [url, opts] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(url).toBe(`${API}/api/summary`)
    expect(opts.method).toBe('POST')
    const body = JSON.parse(opts.body)
    expect(body.transcript).toBe('Felipe: Olá pessoal.\nAna: Tudo bem?\nFelipe: Sim, vamos começar.')
  })

  it('usa label padrão quando falante não está no mapa de nomes', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ markdown: '# Ata' }),
    }))

    const segs = [{ id: 0, start: 0, end: 2, text: 'Oi.', speaker: 'SPEAKER_02' }]
    const { result } = renderHook(() => useSummary())
    act(() => { result.current.generate(segs, {}) })

    await waitFor(() => expect(result.current.status).toBe('done'))

    const body = JSON.parse((fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body)
    expect(body.transcript).toBe('Falante 3: Oi.')
  })

  it('usa "Desconhecido" para segmento sem falante', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ markdown: '# Ata' }),
    }))

    const segs = [{ id: 0, start: 0, end: 2, text: 'Oi.', speaker: null }]
    const { result } = renderHook(() => useSummary())
    act(() => { result.current.generate(segs, {}) })

    await waitFor(() => expect(result.current.status).toBe('done'))

    const body = JSON.parse((fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body)
    expect(body.transcript).toBe('Desconhecido: Oi.')
  })

  it('define status loading durante a chamada', async () => {
    let resolveFetch!: (v: unknown) => void
    vi.stubGlobal('fetch', vi.fn().mockReturnValueOnce(
      new Promise(r => { resolveFetch = r })
    ))

    const { result } = renderHook(() => useSummary())
    act(() => { result.current.generate(segments, names) })

    await waitFor(() => expect(result.current.status).toBe('loading'))
    resolveFetch({ ok: true, json: async () => ({ markdown: '# Ata' }) })
  })

  it('define markdown ao sucesso', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ markdown: '# Ata da reunião\n\nDecisões tomadas.' }),
    }))

    const { result } = renderHook(() => useSummary())
    act(() => { result.current.generate(segments, names) })

    await waitFor(() => expect(result.current.markdown).toBe('# Ata da reunião\n\nDecisões tomadas.'))
    expect(result.current.status).toBe('done')
  })

  it('define error em resposta não-ok', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'Serviço indisponível' }),
    }))

    const { result } = renderHook(() => useSummary())
    act(() => { result.current.generate(segments, names) })

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toContain('Serviço indisponível')
  })

  it('prepõe o cabeçalho da reunião (dados + participantes) à ata gerada', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ markdown: '## Objetivo\nAlinhar.' }),
    }))

    const meta = { title: 'Go Live', startedAt: new Date(2026, 6, 2, 16, 33).getTime(), durationMs: 60000 }
    const { result } = renderHook(() => useSummary())
    act(() => { result.current.generate(segments, names, meta) })
    await waitFor(() => expect(result.current.status).toBe('done'))

    expect(result.current.markdown).toContain('# Ata — Go Live')
    expect(result.current.markdown).toContain('**Participantes:** Felipe, Ana')
    expect(result.current.markdown).toContain('## Objetivo\nAlinhar.')
    // O resultado salvo no histórico leva o cabeçalho junto
    expect(result.current.result?.markdown).toBe(result.current.markdown)
  })

  it('envia o prompt customizado das configurações', async () => {
    localStorage.setItem('app_settings', JSON.stringify({ ataPrompt: 'Resuma:\n{{TRANSCRICAO}}' }))
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ markdown: '# Ata' }),
    }))

    const { result } = renderHook(() => useSummary())
    act(() => { result.current.generate(segments, names) })
    await waitFor(() => expect(result.current.status).toBe('done'))

    const body = JSON.parse((fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body)
    expect(body.prompt).toBe('Resuma:\n{{TRANSCRICAO}}')
    localStorage.clear()
  })

  it('não envia prompt quando a configuração está vazia', async () => {
    localStorage.clear()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ markdown: '# Ata' }),
    }))

    const { result } = renderHook(() => useSummary())
    act(() => { result.current.generate(segments, names) })
    await waitFor(() => expect(result.current.status).toBe('done'))

    const body = JSON.parse((fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body)
    expect(body.prompt).toBeUndefined()
  })

  it('define error em falha de rede', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('Network error')))

    const { result } = renderHook(() => useSummary())
    act(() => { result.current.generate(segments, names) })

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBeTruthy()
  })
})
