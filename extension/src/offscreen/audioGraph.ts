export interface AudioGraphOptions {
  tabGain?: number  // padrão 1.0
  micGain?: number  // padrão 1.0; reduza para mitigar eco (ex: 0.7)
  tabOnly?: boolean // ignora microfone — fallback quando eco é inaceitável
}

/**
 * Monta o grafo Web Audio que mixa o áudio da aba (tab) com o microfone.
 * Suporta controle de ganho e modo tabOnly para mitigação de eco.
 * Retorna o MediaStreamAudioDestinationNode cujo .stream alimenta o MediaRecorder.
 */
export function buildAudioGraph(
  ctx: AudioContext,
  tabStream: MediaStream,
  micStream: MediaStream,
  options: AudioGraphOptions = {},
): MediaStreamAudioDestinationNode {
  const { tabGain = 1.0, micGain = 1.0, tabOnly = false } = options
  const channels = tabOnly ? 1 : 2

  const tabSrc = ctx.createMediaStreamSource(tabStream)
  const tabGainNode = ctx.createGain()
  tabGainNode.gain.value = tabGain
  tabSrc.connect(tabGainNode)

  const merger = ctx.createChannelMerger(channels)
  const dest = ctx.createMediaStreamDestination()

  tabGainNode.connect(merger, 0, 0)

  if (!tabOnly) {
    const micSrc = ctx.createMediaStreamSource(micStream)
    const micGainNode = ctx.createGain()
    micGainNode.gain.value = micGain
    micSrc.connect(micGainNode)
    micGainNode.connect(merger, 0, 1)
  }

  merger.connect(dest)
  return dest
}
