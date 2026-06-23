interface VersionMeta {
  id: string
  createdAt: number
}

interface Props {
  versions: VersionMeta[]
  activeId: string | null
  onSelect: (id: string) => void
  onDelete: (id: string) => void
}

/** Data legível da transcrição; entradas legadas (createdAt 0) não têm data. */
function formatarData(createdAt: number): string {
  if (!createdAt) return 'sem data'
  return new Date(createdAt).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Lista das transcrições de uma reunião, cada uma com a data em que foi feita.
 * A ativa fica destacada; clicar troca a exibida; cada uma pode ser apagada.
 * Não renderiza nada quando não há transcrição.
 */
export default function TranscriptVersions({ versions, activeId, onSelect, onDelete }: Props) {
  if (versions.length === 0) return null

  return (
    <section className="transcript-versions" aria-label="Transcrições">
      <ul className="transcript-versions-list">
        {versions.map((v) => (
          <li key={v.id} className={v.id === activeId ? 'ativa' : undefined}>
            <button
              type="button"
              className="transcript-version"
              aria-label={`Selecionar transcrição de ${formatarData(v.createdAt)}`}
              aria-current={v.id === activeId ? 'true' : undefined}
              onClick={() => onSelect(v.id)}
            >
              {formatarData(v.createdAt)}
            </button>
            <button
              type="button"
              className="btn-danger transcript-delete"
              aria-label={`Apagar transcrição de ${formatarData(v.createdAt)}`}
              onClick={() => onDelete(v.id)}
            >
              🗑
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
