import type { SpeakerEvent } from '../../storage/recordings'

/**
 * Acumula intervalos de "falante ativo" lidos do DOM durante a gravação.
 *
 * A cada amostragem o chamador informa quem está falando AGORA (`observar`); o
 * gravador mescla observações consecutivas do mesmo falante num único intervalo
 * e fecha o anterior quando o falante muda. `null` = ninguém falando (vira um
 * gap, não um intervalo). Tempos são relativos ao início da gravação (`t0Ms`),
 * em ms — o mesmo eixo t=0 dos timestamps da transcrição, para a fusão
 * nome(DOM) × diarização (ver review/speakerAlignment.ts).
 */
export class GravadorDeFalantes {
  private atual: { name: string; startMs: number } | null = null
  private readonly eventos: SpeakerEvent[] = []

  constructor(private readonly t0Ms: number) {}

  /** Registra quem fala em `agoraMs` (relógio absoluto). `null` = silêncio. */
  observar(nome: string | null, agoraMs: number): void {
    if (this.atual?.name === nome) return // mesmo falante: estende o intervalo
    const rel = agoraMs - this.t0Ms
    this.fechar(rel)
    this.atual = nome ? { name: nome, startMs: rel } : null
  }

  /** Fecha o intervalo aberto e devolve a timeline acumulada. */
  finalizar(agoraMs: number): SpeakerEvent[] {
    this.fechar(agoraMs - this.t0Ms)
    return this.eventos
  }

  private fechar(endMs: number): void {
    if (this.atual) {
      this.eventos.push({ name: this.atual.name, startMs: this.atual.startMs, endMs })
      this.atual = null
    }
  }
}
