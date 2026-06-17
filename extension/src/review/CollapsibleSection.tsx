import { useState, type ReactNode } from 'react'

interface Props {
  title: string
  defaultOpen?: boolean
  className?: string
  children: ReactNode
}

/**
 * Seção "sanfona": cabeçalho clicável que expande/recolhe o conteúdo. O corpo
 * fica sempre no DOM (oculto via `hidden`) para que o print/PDF da ata funcione
 * mesmo recolhido.
 */
export default function CollapsibleSection({ title, defaultOpen = true, className, children }: Props) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className={`collapsible${className ? ` ${className}` : ''}`}>
      <button
        type="button"
        className="collapsible-header"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className={`chevron${open ? ' open' : ''}`} aria-hidden>▸</span>
        <span className="collapsible-title">{title}</span>
      </button>
      <div className="collapsible-body" hidden={!open}>
        {children}
      </div>
    </section>
  )
}
