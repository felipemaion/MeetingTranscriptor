// Configurações do app, persistidas em localStorage (compartilhado por todas
// as páginas da extensão: review, popup, settings, offscreen — mesma origem).

export interface AppSettings {
  backendUrl: string
  ataModel: 'sonnet' | 'opus' | 'haiku'
  ataPrompt: string          // '' = usa o prompt padrão do servidor (PROMPT_ATA.md)
  ataPrompts: Record<string, string>  // prompts salvos pelo usuário (nome → texto)
  language: string          // 'pt' | 'auto' | 'en' | 'es' | …
  defaultSpeakers: string   // '' = automático; ou um número
  micGain: number           // 0..1.5 (ganho do microfone na mixagem)
}

export const DEFAULT_SETTINGS: AppSettings = {
  backendUrl: 'http://127.0.0.1:8765',
  ataModel: 'sonnet',
  ataPrompt: '',
  ataPrompts: {},
  language: 'pt',
  defaultSpeakers: '',
  micGain: 0.7,
}

const KEY = 'app_settings'

export function getSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(patch: Partial<AppSettings>): AppSettings {
  const next = { ...getSettings(), ...patch }
  localStorage.setItem(KEY, JSON.stringify(next))
  return next
}

/** URL do backend sem barra final, para concatenar com `/api/...`. */
export function backendUrl(): string {
  return getSettings().backendUrl.replace(/\/+$/, '')
}
