interface VersionMeta {
  id: string
  createdAt: number
  model: string
}

interface Props {
  versions: VersionMeta[]
  activeId: string | null
  onSelect: (id: string) => void
  onDelete: (id: string) => void
}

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
 * Lista navegável das atas de uma reunião, cada uma com a data de criação e o
 * modelo usado. A ativa fica destacada; clicar troca a exibida; cada uma pode
 * ser apagada. Não renderiza nada quando não há ata.
 */
export default function SummaryVersions({ versions, activeId, onSelect, onDelete }: Props) {
  if (versions.length === 0) return null

  return (
    <section className="summary-versions" aria-label="Atas geradas">
      <ul className="transcript-versions-list">
        {versions.map((v) => {
          const rotulo = `${formatarData(v.createdAt)} · ${v.model}`
          return (
            <li key={v.id} className={v.id === activeId ? 'ativa' : undefined}>
              <button
                type="button"
                className="transcript-version"
                aria-label={`Selecionar ata de ${rotulo}`}
                aria-current={v.id === activeId ? 'true' : undefined}
                onClick={() => onSelect(v.id)}
              >
                {rotulo}
              </button>
              <button
                type="button"
                className="btn-danger transcript-delete"
                aria-label={`Apagar ata de ${rotulo}`}
                onClick={() => onDelete(v.id)}
              >
                🗑
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
