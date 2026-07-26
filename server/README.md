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
| `GET` | `/api/jobs` | Lista os jobs (status/stage/progress) |
| `POST` | `/api/stream/chunk` | Transcrição rápida de trecho (preview) |
| `POST` | `/api/summary` | Gera ata via `claude` CLI → `{markdown}` |
| `GET` | `/api/summary/prompt` | Prompt padrão da ata (base para customizar) |

### Paralelismo (`MAX_JOBS`)

Por padrão roda **1 transcrição por vez**. Ajustável de 3 formas (precedência:
arquivo > env > default):
- **Tela de configurações** (⚙️) → "Transcrições em paralelo": grava via
  `POST /api/config` e **persiste** em `~/.meetingtranscriptor/config.json`
  (sobrevive a restart). Mudança vale em runtime, sem reiniciar.
- **Env** `MAX_JOBS=2` (usado se não houver arquivo).

Cuidado: WhisperX é pesado em CPU e RAM (cada job carrega os modelos), então
valores altos saturam a máquina e podem estourar a memória — aumente conforme os
núcleos/RAM disponíveis.

### POST /api/summary

Requer o [Claude CLI](https://claude.com/claude-code) instalado e autenticado
(`claude` no PATH, ou configure `CLAUDE_BIN`) — passo a passo em
"Configurar o Gerar ata" no [README da raiz](../README.md). Usa o prompt de `docs/PROMPT_ATA.md`, ou o
`prompt` opcional do corpo (configurável na tela ⚙️ da extensão; se ele não
contiver `{{TRANSCRICAO}}`, a transcrição é anexada ao fim).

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
