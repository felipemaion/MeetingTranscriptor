export interface Segment {
  id: number
  start: number
  end: number
  text: string
  speaker: string | null
  words?: Word[]
}

export interface Word {
  start: number
  end: number
  word: string
  speaker: string | null
  score?: number
}

export type SpeakerNames = Record<string, string>

export interface Transcript {
  duration: number
  language: string
  speakers: string[]
  segments: Segment[]
}
