# Board de Tarefas

Cada agente pega a **primeira tarefa não concluída** do seu papel. Marque `[x]`
ao terminar (commit feito e testes verdes) e avise o orquestrador.
Tarefas pequenas e atômicas de propósito.

Legenda: `[ ]` pendente · `[~]` em andamento · `[x]` concluída.

## backend (branch `agent/backend`)
- [ ] B0. Scaffold do servidor: `server/app.py` (FastAPI), `requirements-server.txt`,
      `tests/server/` com pytest. Endpoint `GET /health` + teste.
- [ ] B1. `POST /api/transcribe` aceita upload e cria job em memória (teste com
      `Transcritor` mockado). Retorna `job_id`.
- [ ] B2. `GET /api/jobs/{id}` com status/stage/progress (teste).
- [ ] B3. `GET /api/jobs/{id}/events` (SSE) ligando o `progress_hook` do
      `Transcritor` (teste com hook fake).
- [ ] B4. `GET /api/jobs/{id}/result` devolvendo segmentos no shape do contrato.
- [ ] B5. CORS para `chrome-extension://*` + tratamento de erro padronizado.
- [ ] B6. README do servidor: como rodar (`uvicorn server.app:app`).

## extension (branch `agent/extension`)
- [ ] E0. Scaffold Vite + @crxjs + TS + Manifest V3 + Vitest. `npm test` verde.
- [ ] E1. Detecção de reunião do Meet por URL (função pura + teste).
- [ ] E2. Content script confirma call ativa e detecta fim (lógica testável).
- [ ] E3. Offscreen: capturar aba + mic e mixar (Web Audio) — funções puras de
      montagem do grafo testadas; integração mínima.
- [ ] E4. Gravar com MediaRecorder e salvar no IndexedDB (camada de storage do
      contrato, com teste).
- [ ] E5. Abrir a página de revisão ao encerrar + indicador de gravação.

## review-ui (branch `agent/review-ui`)
- [x] U0. Scaffold da página `extension/src/review/` (React + TS) + Vitest.
- [x] U1. Ler `?rec=<id>`, carregar gravação via storage (mock) e montar `<audio>`.
- [x] U2. Render por turnos com `Falante N:` + timestamp (agrupamento testado).
- [x] U3. Contagem de falantes no topo.
- [x] U4. Renomear falante (propaga + persiste) — testado.
- [ ] U5. Clique na fala → toca o trecho; destaque do trecho ativo (testado).
- [ ] U6. Botão Transcrever chamando o backend + barra de progresso (SSE).
- [ ] U7. Exportar txt/srt/json.

## Dependências entre tarefas
- U6 depende de B1–B4 (API pronta). U1–U5 podem andar antes, usando mocks do
  contrato. E5 depende de E4 e da existência da página (U0).
