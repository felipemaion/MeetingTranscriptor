import { useEffect, useState } from 'react'
import { getSettings, saveSettings, backendUrl, DEFAULT_SETTINGS } from '../shared/settings'
import type { AppSettings } from '../shared/settings'

export default function SettingsApp() {
  const [s, setS] = useState<AppSettings>(getSettings)
  // MAX_JOBS vive no backend (não no localStorage): lido/gravado via /api/config.
  const [maxJobs, setMaxJobs] = useState<number | null>(null)
  const [maxJobsErr, setMaxJobsErr] = useState(false)
  const [promptPadrao, setPromptPadrao] = useState('')
  const [promptErr, setPromptErr] = useState(false)
  const [nomePrompt, setNomePrompt] = useState('')

  // Qual prompt está em uso: '' = padrão do servidor; nome = prompt salvo;
  // texto sem nome correspondente = "personalizado (não salvo)".
  const usandoPadrao = !s.ataPrompt.trim()
  const nomeAtivo = Object.keys(s.ataPrompts).find((n) => s.ataPrompts[n] === s.ataPrompt) ?? ''

  function update<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    setS(saveSettings({ [key]: value } as Partial<AppSettings>))
  }

  useEffect(() => {
    fetch(`${backendUrl()}/api/config`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setMaxJobs(d.max_jobs))
      .catch(() => setMaxJobsErr(true))
    fetch(`${backendUrl()}/api/summary/prompt`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setPromptPadrao(d.prompt))
      .catch(() => setPromptErr(true))
  }, [])

  function salvarPrompt() {
    const nome = nomePrompt.trim()
    if (!nome) return
    const texto = usandoPadrao ? promptPadrao : s.ataPrompt
    setS(saveSettings({ ataPrompts: { ...s.ataPrompts, [nome]: texto }, ataPrompt: texto }))
    setNomePrompt('')
  }

  function excluirPrompt() {
    const { [nomeAtivo]: _removido, ...resto } = s.ataPrompts
    setS(saveSettings({ ataPrompts: resto, ataPrompt: '' }))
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

      <div className="setting">
        <span>Prompt da ata</span>
        <select
          value={usandoPadrao ? '' : nomeAtivo || '__custom__'}
          onChange={(e) => update('ataPrompt', e.target.value === '' ? '' : s.ataPrompts[e.target.value])}
          aria-label="Prompt em uso"
        >
          <option value="">Padrão do servidor</option>
          {Object.keys(s.ataPrompts).map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
          {!usandoPadrao && !nomeAtivo && <option value="__custom__">personalizado (não salvo)</option>}
        </select>
        <textarea
          rows={12}
          value={usandoPadrao ? promptPadrao : s.ataPrompt}
          onChange={(e) => update('ataPrompt', e.target.value)}
          aria-label="Prompt da ata"
        />
        <small>
          Instruções enviadas ao Claude em "Gerar ata". Use {'{{TRANSCRICAO}}'} onde a
          transcrição deve entrar (sem o placeholder, ela é anexada ao fim). Editar o
          texto cria uma versão personalizada; apagar tudo volta ao padrão.
        </small>
        <div className="prompt-actions">
          <input
            type="text"
            value={nomePrompt}
            placeholder="nome para salvar"
            onChange={(e) => setNomePrompt(e.target.value)}
            aria-label="Nome do prompt"
          />
          <button type="button" onClick={salvarPrompt} disabled={!nomePrompt.trim()}>Salvar prompt</button>
          {nomeAtivo && <button type="button" onClick={excluirPrompt}>Excluir prompt "{nomeAtivo}"</button>}
        </div>
        {promptErr && <small className="error">Servidor indisponível — não foi possível carregar o prompt padrão.</small>}
      </div>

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
        {/* Preserva a biblioteca de prompts salvos — restaurar não deve apagá-la. */}
        <button onClick={() => setS(saveSettings({ ...DEFAULT_SETTINGS, ataPrompts: s.ataPrompts }))}>Restaurar padrões</button>
        <a href="../review/index.html">← Minhas Reuniões</a>
      </div>
    </main>
  )
}
