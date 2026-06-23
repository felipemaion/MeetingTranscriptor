/**
 * Lê do DOM quem está falando AGORA.
 *
 * O MECANISMO é comum a toda plataforma: achar o "tile" do participante que
 * está com o realce de fala (speaking ring) e extrair o nome dele. Só os
 * SELETORES mudam por plataforma (Teams/Meet/Zoom) — ver `seletores.ts`.
 *
 * ⚠️ Os seletores de cada plataforma precisam ser confirmados no DOM REAL (a
 * UI do Teams/Meet muda com frequência). Use o snippet em
 * `docs/DESCOBRIR_SELETOR_FALANTE.md` numa reunião aberta para validar/atualizar.
 */
export interface SeletoresFalante {
  /** Candidatos para o realce de fala (speaking ring); tentados em ordem. */
  falandoAgora: string[]
  /** Do realce de fala, sobe até este ancestral (o tile do participante). */
  tileAncestor?: string
  /** Elemento com o nome do participante, dentro do tile (textContent). */
  nomeSeletor?: string
  /** Ou: atributo que carrega o nome (no tile ou no nomeSeletor). */
  nomeAtributo?: string
}

export function lerFalanteAtivo(doc: Document, sel: SeletoresFalante): string | null {
  for (const candidato of sel.falandoAgora) {
    const marca = doc.querySelector(candidato)
    if (!marca) continue
    const tile = sel.tileAncestor ? marca.closest(sel.tileAncestor) ?? marca : marca
    const alvo = sel.nomeSeletor ? tile.querySelector(sel.nomeSeletor) ?? tile : tile
    const bruto = sel.nomeAtributo ? alvo.getAttribute(sel.nomeAtributo) : alvo.textContent
    const nome = bruto?.trim()
    if (nome) return nome
  }
  return null
}
