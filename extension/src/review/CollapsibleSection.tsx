import { useState, type ReactNode } from 'react'

interface Props {
  title: string
  defaultOpen?: boolean
  className?: string
  /** Ações exibidas no próprio título da sanfona (ex.: exportar/gerar ata). */
  actions?: ReactNode
  children: ReactNode
}

/**
 * Seção "sanfona": cabeçalho clicável que expande/recolhe o conteúdo. O corpo
 * fica sempre no DOM (oculto via `hidden`) para que o print/PDF da ata funcione
 * mesmo recolhido. `actions` ficam no título, ao lado do toggle (fora do botão,
 * para não aninhar botões nem disparar o recolher ao clicá-las).
 */
export default function CollapsibleSection({ title, defaultOpen = true, className, actions, children }: Props) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className={`collapsible${className ? ` ${className}` : ''}`}>
      <div className="collapsible-header">
        <button
          type="button"
          className="collapsible-toggle"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <span className={`chevron${open ? ' open' : ''}`} aria-hidden>▸</span>
          <span className="collapsible-title">{title}</span>
        </button>
        {actions && <div className="collapsible-actions">{actions}</div>}
      </div>
      <div className="collapsible-body" hidden={!open}>
        {children}
      </div>
    </section>
  )
}
