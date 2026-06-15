# MeetingTranscriptor — Servidor Backend

Servidor FastAPI que expõe a API de transcrição para a extensão Chrome.
Porta padrão: **8765**.

## Pré-requisitos

- Python 3.10+
- `.venv` configurado com `requirements.txt` e `requirements-server.txt`

```bash
pip install -r requirements.txt -r requirements-server.txt
```

## Rodar

```bash
source .venv/bin/activate
uvicorn server.app:app --host 127.0.0.1 --port 8765 --reload
```

## Endpoints

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/health` | Health check |
| `POST` | `/api/transcribe` | Envia áudio → `202 {job_id}` |
| `GET` | `/api/jobs/{id}` | Status/stage/progress |
| `GET` | `/api/jobs/{id}/events` | SSE de progresso (stream) |
| `GET` | `/api/jobs/{id}/result` | Segmentos com falantes |
| `POST` | `/api/stream/chunk` | Transcrição rápida de trecho (preview) |
| `POST` | `/api/summary` | Gera ata via `claude` CLI → `{markdown}` |

### POST /api/summary

Requer o [Claude CLI](https://claude.ai/code) instalado e autenticado (`claude`
no PATH, ou configure `CLAUDE_BIN`). Usa o prompt de `docs/PROMPT_ATA.md`.

```bash
curl -s http://127.0.0.1:8765/api/summary \
  -H 'Content-Type: application/json' \
  -d '{"transcript": "Falante 1: Bom dia.\nFalante 2: Olá!", "model": "sonnet"}'
```

Variáveis de ambiente opcionais:
- `CLAUDE_BIN` — caminho do binário (default: `claude`)
- `PROMPT_ATA_PATH` — caminho alternativo para o arquivo de prompt

## Testes

```bash
pytest tests/server/
```
