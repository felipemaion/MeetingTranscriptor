import { useState } from 'react'
import { getSettings, saveSettings, DEFAULT_SETTINGS } from '../shared/settings'
import type { AppSettings } from '../shared/settings'

export default function SettingsApp() {
  const [s, setS] = useState<AppSettings>(getSettings)

  function update<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    setS(saveSettings({ [key]: value } as Partial<AppSettings>))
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

      <p className="settings-saved" role="status">As alterações são salvas automaticamente.</p>

      <div className="settings-footer">
        <button onClick={() => setS(saveSettings(DEFAULT_SETTINGS))}>Restaurar padrões</button>
        <a href="../review/index.html">← Minhas Reuniões</a>
      </div>
    </main>
  )
}
