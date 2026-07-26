import { lerFalanteAtivo, type SeletoresFalante } from './probe'

/**
 * Seletores de "quem fala agora" por plataforma.
 *
 * ⚠️ ATENÇÃO: estes seletores são PALPITES baseados em padrões conhecidos da UI
 * e NÃO foram validados no DOM real (a UI do Teams/Meet muda com frequência).
 * Antes de confiar na captura, rode o snippet de
 * `docs/DESCOBRIR_SELETOR_FALANTE.md` numa reunião aberta e ajuste aqui.
 * O MECANISMO (probe.ts) é testado; o que falta validar é só o seletor certo.
 */

// Teams web: o realce de fala costuma ser um <div data-tid="voice-level-stream-outline">
// dentro do tile do participante; o nome aparece num elemento de roster do tile.
const TEAMS: SeletoresFalante = {
  falandoAgora: ['[data-tid="voice-level-stream-outline"]'],
  tileAncestor: '[data-tid^="participant"]',
  nomeAtributo: 'aria-label',
}

// Google Meet: tiles com [data-participant-id]; quando alguém fala, o tile ganha
// uma marca de fala. O nome fica num elemento de legenda do tile.
const MEET: SeletoresFalante = {
  falandoAgora: ['[data-participant-id] [class*="speaking" i]'],
  tileAncestor: '[data-participant-id]',
  nomeAtributo: 'data-self-name',
}

const PADROES: Record<string, SeletoresFalante> = {
  'teams.microsoft.com': TEAMS,
  'teams.live.com': TEAMS,
  'meet.google.com': MEET,
}

/** Falante ativo lido do DOM da página, ou null se a plataforma não é suportada. */
export function falanteAtivoDaPagina(doc: Document, hostname: string): string | null {
  const sel = PADROES[hostname]
  return sel ? lerFalanteAtivo(doc, sel) : null
}
