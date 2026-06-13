interface Props {
  speakers: string[]
}

export default function SpeakerCount({ speakers }: Props) {
  const n = speakers.length
  if (n === 0) return null
  return (
    <p className="speaker-count">
      {n === 1 ? '1 falante detectado' : `${n} falantes detectados`}
    </p>
  )
}
