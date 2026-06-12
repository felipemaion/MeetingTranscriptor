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

## Testes

```bash
pytest tests/server/
```
