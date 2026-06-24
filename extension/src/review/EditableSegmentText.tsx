import { useEffect, useState } from 'react'

interface Props {
  value: string
  onSave: (text: string) => void
  /** Chamado ao ENTRAR em edição — usado para pausar o áudio. */
  onEditStart?: () => void
}

/**
 * Trecho da transcrição editável: clique para editar (pausa o áudio), o
 * salvamento é automático ao sair do campo (blur). Esc cancela. Só salva quando
 * o texto muda de fato e não fica vazio.
 */
export default function EditableSegmentText({ value, onSave, onEditStart }: Props) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)

  useEffect(() => { setDraft(value) }, [value])

  function startEditing(e: { stopPropagation: () => void }) {
    e.stopPropagation()
    onEditStart?.()
    setEditing(true)
  }

  function commit() {
    setEditing(false)
    const trimmed = draft.trim()
    if (trimmed && trimmed !== value) onSave(trimmed)
    else setDraft(value)
  }

  if (editing) {
    return (
      <textarea
        className="text text-edit"
        aria-label="Editar trecho da transcrição"
        autoFocus
        rows={2}
        value={draft}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.key === 'Escape') { setDraft(value); setEditing(false) }
        }}
      />
    )
  }

  return (
    <span
      className="text text-editable"
      role="button"
      tabIndex={0}
      title="Clique para editar"
      onClick={startEditing}
      onKeyDown={(e) => { if (e.key === 'Enter') startEditing(e) }}
    >
      {value}
    </span>
  )
}
