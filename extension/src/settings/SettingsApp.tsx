import { useEffect, useState } from 'react'
import { getSettings, saveSettings, backendUrl, DEFAULT_SETTINGS } from '../shared/settings'
import type { AppSettings } from '../shared/settings'

export default function SettingsApp() {
  const [s, setS] = useState<AppSettings>(getSettings)
  // MAX_JOBS vive no backend (não no localStorage): lido/gravado via /api/config.
  const [maxJobs, setMaxJobs] = useState<number | null>(null)
  const [maxJobsErr, setMaxJobsErr] = useState(false)
  const [promptErr, setPromptErr] = useState(false)

  function update<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    setS(saveSettings({ [key]: value } as Partial<AppSettings>))
  }

  useEffect(() => {
    fetch(`${backendUrl()}/api/config`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setMaxJobs(d.max_jobs))
      .catch(() => setMaxJobsErr(true))
  }, [])

  async function carregarPromptPadrao() {
    setPromptErr(false)
    try {
      const r = await fetch(`${backendUrl()}/api/summary/prompt`)
      if (!r.ok) throw new Error()
      update('ataPrompt', (await r.json()).prompt)
    } catch {
      setPromptErr(true)
    }
  }

  async function updateMaxJobs(n: number) {
    const v = Math.max(1, n)
    setMaxJobs(v)
    try {
      const r = await fetch(`${backendUrl()}/api/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ max_jobs: v }),
      })
      if (r.ok) setMaxJobs((await r.json()).max_jobs)
      else setMaxJobsErr(true)
    } catch {
      setMaxJobsErr(true)
    }
  }

  return (
    <main className="settings">
      <h1>⚙️ Configurações</h1>

      <label className="setting">
        <span>Servidor (backend)</span>
        <input
          type="url"
          value={s.backendUrl}
          onChange={(e) => update('backendUrl', e.target.value)}
          aria-label="URL do backend"
        />
        <small>Onde roda a API de transcrição. Padrão: http://127.0.0.1:8765</small>
      </label>

      <label className="setting">
        <span>Modelo da ata</span>
        <select value={s.ataModel} onChange={(e) => update('ataModel', e.target.value as AppSettings['ataModel'])}>
          <option value="sonnet">Claude Sonnet (recomendado)</option>
          <option value="opus">Claude Opus (mais capaz)</option>
          <option value="haiku">Claude Haiku (mais rápido/barato)</option>
        </select>
        <small>Modelo do Claude CLI usado em "Gerar ata".</small>
      </label>

      <label className="setting">
        <span>Prompt da ata</span>
        <textarea
          rows={8}
          value={s.ataPrompt}
          placeholder="Vazio = prompt padrão do servidor (docs/PROMPT_ATA.md)"
          onChange={(e) => update('ataPrompt', e.target.value)}
          aria-label="Prompt da ata"
        />
        <small>
          Instruções enviadas ao Claude em "Gerar ata". Use {'{{TRANSCRICAO}}'} onde a
          transcrição deve entrar (sem o placeholder, ela é anexada ao fim). Vazio = padrão.
        </small>
        <button type="button" onClick={carregarPromptPadrao}>Carregar padrão para editar</button>
        {promptErr && <small className="error">Servidor indisponível — não foi possível carregar o prompt padrão.</small>}
      </label>

      <label className="setting">
        <span>Idioma da transcrição</span>
        <select value={s.language} onChange={(e) => update('language', e.target.value)}>
          <option value="pt">Português</option>
          <option value="auto">Detectar automaticamente</option>
          <option value="en">Inglês</option>
          <option value="es">Espanhol</option>
        </select>
      </label>

      <label className="setting">
        <span>Nº de falantes padrão</span>
        <input
          type="number"
          min={1}
          max={20}
          value={s.defaultSpeakers}
          placeholder="automático"
          onChange={(e) => update('defaultSpeakers', e.target.value)}
          aria-label="Número de falantes padrão"
        />
        <small>Pré-preenche o campo ao transcrever (vazio = automático).</small>
      </label>

      <label className="setting">
        <span>Ganho do microfone: {s.micGain.toFixed(1)}</span>
        <input
          type="range"
          min={0}
          max={1.5}
          step={0.1}
          value={s.micGain}
          onChange={(e) => update('micGain', Number(e.target.value))}
          aria-label="Ganho do microfone"
        />
        <small>Volume do seu microfone na mixagem (mais baixo reduz eco).</small>
      </label>

      <label className="setting">
        <span>Transcrições em paralelo (MAX_JOBS)</span>
        <input
          type="number"
          min={1}
          max={8}
          value={maxJobs ?? ''}
          disabled={maxJobs === null}
          onChange={(e) => updateMaxJobs(Number(e.target.value))}
          aria-label="Transcrições em paralelo"
        />
        <small className="warn">
          ⚠️ WhisperX é pesado (CPU + RAM): cada job carrega os modelos. Mais de 1
          raramente acelera e pode estourar a memória — aumente só se tiver
          núcleos/RAM sobrando. Recomendado: 1.
        </small>
        {maxJobs === null && !maxJobsErr && <small>Lendo do servidor…</small>}
        {maxJobsErr && <small className="error">Servidor indisponível — não foi possível ler/gravar o MAX_JOBS.</small>}
      </label>

      <p className="settings-saved" role="status">As alterações são salvas automaticamente.</p>

      <div className="settings-footer">
        <button onClick={() => setS(saveSettings(DEFAULT_SETTINGS))}>Restaurar padrões</button>
        <a href="../review/index.html">← Minhas Reuniões</a>
      </div>
    </main>
  )
}
