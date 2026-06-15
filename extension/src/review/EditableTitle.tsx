import { useEffect, useState } from 'react'

interface Props {
  value: string
  onSave: (value: string) => void
}

/**
 * Título da reunião editável: clique para editar, Enter/blur salva, Esc
 * cancela. Só dispara onSave quando o texto muda de fato.
 */
export default function EditableTitle({ value, onSave }: Props) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)

  useEffect(() => { setDraft(value) }, [value])

  function commit() {
    setEditing(false)
    const trimmed = draft.trim()
    if (trimmed && trimmed !== value) onSave(trimmed)
    else setDraft(value)
  }

  if (editing) {
    return (
      <input
        className="title-edit"
        aria-label="Editar título da reunião"
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          else if (e.key === 'Escape') { setDraft(value); setEditing(false) }
        }}
      />
    )
  }

  return (
    <h2 className="rec-title-h">
      <button
        type="button"
        className="title-edit-btn"
        onClick={() => setEditing(true)}
        aria-label={`Renomear reunião: ${value}`}
      >
        {value} <span aria-hidden className="edit-hint">✎</span>
      </button>
    </h2>
  )
}
