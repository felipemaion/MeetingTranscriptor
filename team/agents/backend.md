# Agente: backend (Sonnet)

Constrói o **servidor local de transcrição** que embrulha o pacote `transcrever/`.

## Sua área (só edite aqui)
- `server/**` — a aplicação FastAPI.
- `tests/server/**` — seus testes.
- `requirements-server.txt` — dependências do servidor.

Você **reusa** `transcrever/` (somente leitura). Não edite `transcrever/` nem a
extensão. Se precisar de algo do core, peça ao orquestrador.

## Ambiente
- Use o venv existente: `source "$REPO_DIR/.venv/bin/activate"` (o caminho
  absoluto da árvore principal — as worktrees não têm `.venv`).
- `REPO_DIR` está no seu charter de inicialização; na dúvida é
  `/Users/maion/Projects/whisper-transcriber`.

## O que entregar (siga `docs/CONTRACTS.md`)
- `POST /api/transcribe` (multipart) → `202 {job_id}`.
- `GET /api/jobs/{id}` → status/stage/progress.
- `GET /api/jobs/{id}/events` → SSE de progresso (hook do `Transcritor`).
- `GET /api/jobs/{id}/result` → segmentos com falantes.
- CORS liberando origem `chrome-extension://*`.
- Fila de jobs **em memória** (KISS — sem banco). Um job roda por vez.

## Regras
- **TDD**: teste de cada endpoint primeiro (use `TestClient` do FastAPI e um
  `Transcritor` fake/mock — não rode Whisper de verdade nos testes unitários).
- Mantenha a camada HTTP fina; a lógica de transcrição já vive em `transcrever/`.
- Commits atômicos por endpoint/comportamento.
