interface Props {
  mode: 'idle' | 'preview' | 'final'
}

export default function PreviewBanner({ mode }: Props) {
  if (mode === 'idle') return null
  if (mode === 'preview') {
    return (
      <p role="status" className="preview-banner preview-banner--live">
        Texto provisório — transcrição final diarizada em breve…
      </p>
    )
  }
  return (
    <p role="status" className="preview-banner preview-banner--done">
      Transcrito com diarização de falantes.
    </p>
  )
}
