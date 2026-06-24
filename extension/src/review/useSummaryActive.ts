import { useEffect, useState } from 'react'
import { backendUrl } from '../shared/settings'

const API = backendUrl()

/**
 * Poll do backend: true enquanto ALGUMA ata está sendo gerada. A geração da ata
 * é um POST síncrono (sem job na fila), então ao recarregar a aba a UI perderia
 * a informação de que há uma geração em curso — este hook a recupera do backend,
 * deixando o botão "Gerar ata" inativo de forma robusta a reload.
 */
export function useSummaryActive(intervalMs = 3000): boolean {
  const [active, setActive] = useState(false)

  useEffect(() => {
    let alive = true
    async function poll() {
      try {
        const res = await fetch(`${API}/api/summary/active`)
        if (!res.ok) return
        const { active: n } = (await res.json()) as { active: number }
        if (alive) setActive(n > 0)
      } catch {
        /* backend fora do ar — ignora */
      }
    }
    poll()
    const t = setInterval(poll, intervalMs)
    return () => { alive = false; clearInterval(t) }
  }, [intervalMs])

  return active
}
