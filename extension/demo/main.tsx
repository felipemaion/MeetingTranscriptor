// Protótipo de design da tela de revisão (itero aqui e tiro screenshot; quando
// aprovado, o agente review-ui implementa igual no app real).
// Mudanças deste protótipo:
//  - transcrição COMPLETA, densa (estilo roteiro): rótulo do falante só quando
//    muda; cada linha continua clicável (toca o trecho).
//  - navegação entre reuniões (sidebar à esquerda).
import { StrictMode, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import SpeakerCount from '../src/review/SpeakerCount'
import rawSegments from './data.json'
import './demo.css'

type Seg = { id: number; start: number; end: number; text: string; speaker: string | null }
const magnaSegments = rawSegments as Seg[]

const fmt = (s: number) =>
  `${Math.floor(s / 60).toString().padStart(2, '0')}:${Math.floor(s % 60).toString().padStart(2, '0')}`
const label = (sp: string | null, names: Record<string, string>) =>
  !sp ? 'Desconhecido' : names[sp] ?? `Falante ${parseInt(sp.replace('SPEAKER_', ''), 10) + 1}`

// Lista de reuniões (a Magna é real; as outras ilustram a navegação).
const MEETINGS = [
  { id: 'magna', title: 'Reunião Magna', date: '12 jun 2026', dur: '39:48', segments: magnaSegments },
  { id: 'plan', title: 'Planejamento Q3', date: '10 jun 2026', dur: '52:10', segments: [] as Seg[] },
  { id: 'one1', title: '1:1 com Ana', date: '08 jun 2026', dur: '23:05', segments: [] as Seg[] },
]

function DemoApp() {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [names, setNames] = useState<Record<string, string>>({})
  const [active, setActive] = useState<number | null>(null)
  const [selected, setSelected] = useState('magna')

  // Persiste os nomes dos falantes por reunião (mesma ideia do useSpeakerNames
  // do app real: localStorage chaveado por id). Renomear → recarregar → mantém.
  const namesKey = (id: string) => `speaker_names:${id}`
  useEffect(() => {
    const raw = localStorage.getItem(namesKey(selected))
    setNames(raw ? JSON.parse(raw) : {})
  }, [selected])
  const saveName = (sid: string, value: string) => {
    setNames((prev) => {
      const next = { ...prev, [sid]: value }
      localStorage.setItem(namesKey(selected), JSON.stringify(next))
      return next
    })
  }

  const meeting = MEETINGS.find((m) => m.id === selected)!
  const segments = meeting.segments
  const speakers = useMemo(
    () => [...new Set(segments.map((s) => s.speaker).filter(Boolean))] as string[],
    [segments],
  )

  const seek = (s: Seg) => {
    setActive(s.id)
    if (audioRef.current) {
      audioRef.current.currentTime = s.start
      audioRef.current.play()
    }
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar-head">Reuniões</div>
        {MEETINGS.map((m) => (
          <button
            key={m.id}
            className={`meeting${m.id === selected ? ' sel' : ''}`}
            onClick={() => { setSelected(m.id); setActive(null) }}
          >
            <span className="m-title">{m.title}</span>
            <span className="m-meta">{m.date} · {m.dur}</span>
          </button>
        ))}
      </aside>

      <main className="review-app">
        <h1>{meeting.title}</h1>
        <audio ref={audioRef} controls src="/magna.m4a" aria-label="Áudio da reunião" />

        {segments.length === 0 ? (
          <p className="empty">Sem transcrição ainda. (reunião de exemplo)</p>
        ) : (
          <>
            <div className="meta-row">
              <SpeakerCount speakers={speakers} />
              <div className="speaker-chips">
                {speakers.map((sid) => (
                  <input
                    key={`${selected}:${sid}`}
                    className="chip"
                    defaultValue={label(sid, names)}
                    aria-label={`Nome de ${sid}`}
                    onBlur={(e) => saveName(sid, e.target.value)}
                  />
                ))}
              </div>
            </div>

            <ol className="transcript">
              {segments.map((s, i) => {
                const changed = i === 0 || segments[i - 1].speaker !== s.speaker
                return (
                  <li
                    key={s.id}
                    className={`line${active === s.id ? ' active' : ''}${changed ? ' spk-change' : ''}`}
                    onClick={() => seek(s)}
                    title="Clique para tocar este trecho"
                  >
                    <span className="time">{fmt(s.start)}</span>
                    <span className="body">
                      {changed && <b className="spk">{label(s.speaker, names)}: </b>}
                      {s.text}
                    </span>
                  </li>
                )
              })}
            </ol>
          </>
        )}
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DemoApp />
  </StrictMode>,
)
