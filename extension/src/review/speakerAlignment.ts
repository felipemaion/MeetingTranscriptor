import type { Segment, SpeakerNames } from './types'
import type { SpeakerEvent } from '../storage/recordings'

/**
 * Fusão diarização × DOM: a diarização por áudio agrupa os segmentos por falante
 * acústico (SPEAKER_00, …); a timeline do DOM diz QUEM falou em cada instante.
 * Casamos os dois por sobreposição temporal e damos a cada falante acústico o
 * nome real majoritário — o resultado encaixa direto no mapa de nomes que a UI
 * de revisão já usa (o usuário ainda pode sobrescrever).
 */

function sobreposicaoMs(
  aIni: number, aFim: number, bIni: number, bFim: number,
): number {
  return Math.max(0, Math.min(aFim, bFim) - Math.max(aIni, bIni))
}

/** Nome do DOM com maior sobreposição com o segmento (segundos), ou null. */
export function nameForSegment(seg: Segment, timeline: SpeakerEvent[]): string | null {
  const iniMs = seg.start * 1000
  const fimMs = seg.end * 1000
  let melhor: string | null = null
  let melhorSobreposicao = 0
  for (const evento of timeline) {
    const sob = sobreposicaoMs(iniMs, fimMs, evento.startMs, evento.endMs)
    if (sob > melhorSobreposicao) {
      melhorSobreposicao = sob
      melhor = evento.name
    }
  }
  return melhor
}

/**
 * Mapeia cada rótulo acústico para o nome real majoritário do DOM entre seus
 * segmentos. Rótulos sem nome correspondente ficam de fora (a UI mantém o
 * rótulo cru). Timeline vazia → mapa vazio.
 */
export function buildSpeakerNamesFromTimeline(
  segments: Segment[],
  timeline: SpeakerEvent[],
): SpeakerNames {
  if (timeline.length === 0) return {}

  const votos = new Map<string, Map<string, number>>()
  for (const seg of segments) {
    if (!seg.speaker) continue
    const nome = nameForSegment(seg, timeline)
    if (!nome) continue
    const contagem = votos.get(seg.speaker) ?? new Map<string, number>()
    contagem.set(nome, (contagem.get(nome) ?? 0) + 1)
    votos.set(seg.speaker, contagem)
  }

  const resultado: SpeakerNames = {}
  for (const [falante, contagem] of votos) {
    let nomeVencedor = ''
    let maxVotos = 0
    for (const [nome, qtd] of contagem) {
      if (qtd > maxVotos) {
        maxVotos = qtd
        nomeVencedor = nome
      }
    }
    if (nomeVencedor) resultado[falante] = nomeVencedor
  }
  return resultado
}
