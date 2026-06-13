import { describe, it, expect, vi, beforeEach } from 'vitest'
import { buildTranscribeFormData, postFinalTranscribe } from '../src/offscreen/finalTranscribe'

describe('buildTranscribeFormData', () => {
  it('inclui campo file com extensão webm', () => {
    const blob = new Blob(['audio'], { type: 'audio/webm' })
    const fd = buildTranscribeFormData(blob, 'audio/webm;codecs=opus')
    const file = fd.get('file') as File
    expect(file).toBeInstanceOf(Blob)
    expect(file.name).toMatch(/\.webm$/)
  })

  it('contém apenas o campo file', () => {
    const blob = new Blob(['audio'], { type: 'audio/webm' })
    const fd = buildTranscribeFormData(blob, 'audio/webm')
    expect([...fd.keys()]).toEqual(['file'])
  })
})

describe('postFinalTranscribe', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
  })

  it('POSTa para /api/transcribe e retorna job_id', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ job_id: 'job-abc' }), { status: 202 }),
    )
    const blob = new Blob(['audio'], { type: 'audio/webm' })
    const jobId = await postFinalTranscribe(blob, 'audio/webm;codecs=opus')
    expect(jobId).toBe('job-abc')
    expect(vi.mocked(fetch)).toHaveBeenCalledWith(
      'http://127.0.0.1:8765/api/transcribe',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('lança erro quando backend retorna 4xx/5xx', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'fail' }), { status: 500 }),
    )
    const blob = new Blob(['audio'])
    await expect(postFinalTranscribe(blob, 'audio/webm')).rejects.toThrow('500')
  })
})
