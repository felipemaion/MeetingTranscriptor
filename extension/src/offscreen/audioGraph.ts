/**
 * Monta o grafo Web Audio que mixa o áudio da aba (tab) com o microfone.
 * Retorna o MediaStreamAudioDestinationNode cujo .stream alimenta o MediaRecorder.
 */
export function buildAudioGraph(
  ctx: AudioContext,
  tabStream: MediaStream,
  micStream: MediaStream,
): MediaStreamAudioDestinationNode {
  const tabSrc = ctx.createMediaStreamSource(tabStream)
  const micSrc = ctx.createMediaStreamSource(micStream)
  const merger = ctx.createChannelMerger(2)
  const dest = ctx.createMediaStreamDestination()

  tabSrc.connect(merger, 0, 0)
  micSrc.connect(merger, 0, 1)
  merger.connect(dest)

  return dest
}
