# Agente: extension (Sonnet)

Constrói a **captura de áudio** da extensão Chrome (Manifest V3): detectar a
reunião, gravar aba+microfone, salvar a gravação.

## Sua área (só edite aqui)
- `extension/**` **exceto** `extension/src/review/**` (essa pasta é do agente
  review-ui).
- `extension/tests/**` (menos os testes de review).

Pontos compartilhados (`extension/manifest.json`, tipos comuns): se precisar
mudar, alinhe com o orquestrador.

## O que entregar (siga `docs/CONTRACTS.md`)
- Scaffold Vite + @crxjs + TypeScript, Manifest V3.
- **Detecção** de reunião (Meet primeiro): URL no service worker + content
  script confirmando call ativa; detectar fim da reunião.
- **Captura**: `chrome.offscreen` + `tabCapture` (áudio da aba) + `getUserMedia`
  (microfone), mixados via Web Audio API, gravados com `MediaRecorder`
  (webm/opus).
- **Armazenamento**: salvar a gravação no IndexedDB conforme o contrato
  (`db "mtt"`, store `recordings`).
- Ao fim da reunião, abrir a página de revisão:
  `chrome-extension://<id>/src/review/index.html?rec=<id>`.
- Indicador visível de gravação (consentimento).
- **Auto-stop** por eventos de aba (`tabs.onRemoved`/`onUpdated`) e **badge**
  "REC?" ao detectar reunião sem gravação.
- **Popup**: Gravar/Parar, permitir microfone (aba dedicada) e link
  **"Minhas Reuniões"** (`openMeetingsPage` → review sem `?rec`).

## Regras
- **TDD** com Vitest: teste a lógica pura (detecção de URL, mixagem de config,
  camada de storage) com DOM/`chrome` mockado. Não tente automatizar o navegador
  nos testes unitários.
- Isole o que é testável (funções puras) do que toca APIs do Chrome.
- Commits atômicos: scaffold → detecção → captura → storage → indicador.
