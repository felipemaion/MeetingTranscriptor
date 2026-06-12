import { useState } from 'react'

interface Props {
  speakerId: string
  currentName: string
  onRename: (speakerId: string, name: string) => void
}

export default function SpeakerRenamer({ speakerId, currentName, onRename }: Props) {
  const [value, setValue] = useState(currentName)

  function commit() {
    if (value.trim()) onRename(speakerId, value.trim())
  }

  return (
    <input
      className="speaker-name-input"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={(e) => e.key === 'Enter' && commit()}
      onBlur={commit}
      aria-label={`Nome do ${currentName}`}
    />
  )
}
