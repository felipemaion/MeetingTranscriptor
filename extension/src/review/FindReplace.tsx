import { useState } from 'react'

interface Props {
  /** Nº de ocorrências da busca no texto atual (para mostrar ao localizar). */
  contar: (find: string) => number
  /** Substitui todas as ocorrências de `find` por `replace`. */
  onSubstituirTudo: (find: string, replace: string) => void
}

/**
 * Localizar e substituir texto na transcrição: mostra quantas ocorrências o
 * termo tem e substitui todas de uma vez. Substituição literal (não regex).
 */
export default function FindReplace({ contar, onSubstituirTudo }: Props) {
  const [find, setFind] = useState('')
  const [replace, setReplace] = useState('')
  const ocorrencias = find ? contar(find) : 0

  return (
    <section className="find-replace" aria-label="Localizar e substituir">
      <input
        className="find-replace-input"
        type="text"
        value={find}
        onChange={(e) => setFind(e.target.value)}
        placeholder="Localizar"
        aria-label="Localizar"
      />
      <input
        className="find-replace-input"
        type="text"
        value={replace}
        onChange={(e) => setReplace(e.target.value)}
        placeholder="Substituir por"
        aria-label="Substituir por"
      />
      <button
        type="button"
        onClick={() => onSubstituirTudo(find, replace)}
        disabled={!find || ocorrencias === 0}
      >
        Substituir tudo
      </button>
      {find && (
        <span className="find-replace-count" aria-live="polite">
          {ocorrencias === 1 ? '1 ocorrência' : `${ocorrencias} ocorrências`}
        </span>
      )}
    </section>
  )
}
