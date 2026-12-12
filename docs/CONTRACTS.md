# Contratos de Integração

Fonte da verdade das interfaces entre os agentes. **Programe contra isto.**
Mudanças aqui só com aprovação do orquestrador.

## 1. Segmento (formato compartilhado)

O mesmo shape vai do backend para a UI. Espelha o `transcrever`.

```jsonc
{
  "id": 0,                 // índice do segmento
  "start": 2.84,           // segundos
  "end": 3.66,
  "text": "boa tarde",
  "speaker": "SPEAKER_00", // ou null se não diarizado
  "words": [               // opcional
    { "start": 2.84, "end": 3.14, "word": "boa", "speaker": "SPEAKER_00", "score": 0.74 }
  ]
}
```

Rótulo de exibição: `SPEAKER_00` → "Falante 1", `SPEAKER_01` → "Falante 2", …
(a UI faz esse mapeamento; nomes customizados sobrescrevem).

## 2. API do backend (FastAPI, `http://127.0.0.1:8765`)

| Método | Rota | Corpo / Resposta |
|--------|------|------------------|
| POST | `/api/transcribe` | multipart: `file` (áudio), opc. `language`, `min_speakers`, `max_speakers` → `202 { "job_id": "<uuid>" }` |
| GET | `/api/jobs/{id}` | `{ "status": "queued\|running\|done\|error", "stage": "load\|transcribe\|align\|diarize\|done", "progress": 0..1, "error": null }` |
| GET | `/api/jobs/{id}/events` | **SSE**: eventos `{ "stage": "...", "message": "...", "progress": 0..1 }` até `done` |
| GET | `/api/jobs/{id}/result` | `{ "duration": 2388.3, "language": "pt", "speakers": ["SPEAKER_00", ...], "segments": [<segmento>, ...] }` |
| GET | `/api/jobs` | `{ "jobs": [{ "id", "status", "stage", "progress", "error" }, ...] }` — para a UI mostrar transcrições em andamento |
| GET | `/api/config` | `{ "max_jobs": 1 }` — paralelismo atual |
| POST | `/api/config` | `{ "max_jobs": 2 }` → ajusta em runtime e persiste; `< 1` → 422 |

- CORS: liberar `chrome-extension://*` (e `http://localhost:*` em dev).
- Erros: `4xx/5xx` com `{ "error": "<mensagem>" }`.
- Fila em memória. Paralelismo configurável por `MAX_JOBS` (default **1**).
  WhisperX é pesado (CPU+RAM); valores altos saturam a máquina.

### 2.1 Estratégia de diarização (quem falou)

O backend liga `diarizar_por_canal` para gravações da extensão, que trazem a
**aba no canal esquerdo (remotos)** e o **microfone no direito (você)**. A partir
disso, e do `min_speakers`/`max_speakers` que a UI envia (campo "Nº de falantes"):

- **≤ 2 falantes (ou sem dica)** → **por canal**, determinístico e sem token:
  você (mic) × remotos (aba). Rótulos: remotos primeiro, você no **último** índice.
- **> 2 falantes** → **híbrido**: o canal ainda garante você × remotos, e o
  **pyannote roda só no canal da aba isolado** para subdividir os remotos, com o
  teto reduzido em 1 (1 falante reservado para você). Degrada para você × remotos
  se o pyannote faltar/falhar.
- **Áudio mono** (import de mp3/m4a, `tabOnly`) → **pyannote** sobre o mix
  completo (sem separação física; honra `min/max_speakers`).

Limite honesto: vários remotos chegam **mixados na mesma aba** (o Meet já os junta
num só stream). O canal nunca confunde você com um remoto, mas separar um remoto
do outro depende do pyannote sobre áudio comprimido — imperfeito. A reatribuição
manual por linha na review-ui é o remate.

## 3. Storage da extensão (IndexedDB)

- DB: `mtt`, versão 1. Store: `recordings` (keyPath `id`).
- Registro de gravação:

```jsonc
{
  "id": "<uuid>",
  "title": "Reunião — 12/06 16:30", // editável pelo usuário (persistido)
  "url": "https://meet.google.com/abc-defg-hij",
  "startedAt": 1718200000000,   // epoch ms
  "durationMs": 2388331,
  "mimeType": "audio/webm;codecs=opus",
  "blob": Blob,                  // o áudio gravado
  "transcript": { ... },         // opc.: resultado diarizado (shape de /result), salvo após transcrever
  "summary": "## Objetivo\n..."  // opc.: ata em Markdown, salva após "Gerar ata"
}
```

- Módulo de storage expõe (usado pela review-ui):
  - `getRecording(id): Promise<Recording>`
  - `listRecordings(): Promise<RecordingMeta[]>` (sem o blob)
  - `saveRecording(rec): Promise<void>`
  - `patchRecording(id, patch): Promise<void>` — mescla campos (título,
    transcript, summary) sem o chamador reescrever o blob.
  - `deleteRecording(id): Promise<void>` — remove o registro inteiro (com o blob).
- Apagar uma reunião pede confirmação; ao confirmar, pergunta se também apaga o
  **áudio** (`deleteRecording`, libera espaço) ou só limpa transcript/summary
  (`patchRecording`, mantém o áudio para retranscrever).
- Persistência: ao reabrir uma reunião, a review-ui hidrata `transcript` e
  `summary` salvos (mostra a transcrição/ata, não o botão "Transcrever"). O
  popup tem o link **"Minhas Reuniões"** que abre a review **sem** `?rec` (lista).

## 4. Abertura da página de revisão

- A extensão abre: `chrome-extension://<id>/src/review/index.html?rec=<id>`.
- A review-ui lê `rec` da query string e chama `getRecording(rec)`.

## 5. Mapa de nomes de falantes

- Persistido localmente (IndexedDB store `speaker_names` ou `chrome.storage.local`),
  chaveado por `recordingId` → `{ "SPEAKER_00": "Felipe", ... }`.
- Reusa o formato aceito pelo CLI (`SPEAKER_00=Felipe,...`) na exportação.

## 6. Preview ao vivo (Fase 4)

Texto provisório durante a reunião, **sem diarização** (rótulos confiáveis só no
passe final via `/api/transcribe`). KISS: um endpoint, estado em memória.

| Método | Rota | Corpo / Resposta |
|--------|------|------------------|
| POST | `/api/stream/chunk` | multipart: `file` (trecho de áudio webm/opus), `stream_id` (uuid), `seq` (int) → `{ "stream_id", "seq", "text": "...", "segments": [{ "start", "end", "text" }] }` |

- Transcrição rápida do trecho (faster-whisper, **sem** align/diarize).
- `start/end` são **relativos ao início da reunião** (a extensão acumula o
  offset e soma; o backend transcreve o trecho isolado).
- A extensão envia trechos a cada ~20–30 s enquanto grava.
- Ao encerrar: a extensão chama `/api/transcribe` com a gravação **completa**; o
  resultado diarizado **substitui** o preview na review-ui.
- A review-ui mostra o preview acumulado e troca pelo final quando este chega.

### 6.1 Ligação real (Fase 12)

**Backend.** `transcrever_chunk` usa um modelo faster-whisper **carregado uma vez**
(cache em memória) e separado do passe final: `WHISPER_PREVIEW_MODEL` (padrão
`large-v3-turbo`), mesmo device/compute_type do servidor, `language` do
servidor, `vad_filter=True`. O trabalho pesado roda fora do event loop (rota
síncrona `def` ou threadpool), para não travar SSE/jobs.

**Trechos (offscreen).** Um **segundo** `MediaRecorder` sobre o mesmo
`dest.stream` da gravação, reiniciado (stop→start) a cada `PREVIEW_CHUNK_MS =
20000`: cada blob é um webm **completo** (decodificável sozinho). A gravação
principal não muda. Envio **sequencial** (um POST por vez, na ordem de `seq`);
offset = duração medida dos trechos anteriores. Servidor fora do ar ⇒ loga e
segue; **nunca** interrompe a gravação.

**Mensagens (`chrome.runtime`)**, timestamps já **absolutos** (segundos desde o
início da reunião):

| type | direção | payload |
|------|---------|---------|
| `PREVIEW_CHUNK` | offscreen → todos | `{ recId, seq, segments: [{start,end,text}] }` |
| `GET_PREVIEW` | painel → offscreen | resposta `{ recId, segments }` (acumulado; `recId: null` se não grava) |
| `RECORDING_SAVED` | (já existe) | o painel mostra "Abrir revisão" para `recId` |

O acumulado vive **em memória no offscreen** (não vai ao IndexedDB): o painel
aberto depois pede `GET_PREVIEW` e continua por `PREVIEW_CHUNK`.

**Onde aparece: painel lateral do Chrome.** Página `src/review/live.html`
(área review-ui), declarada no manifest como `side_panel.default_path` com a
permissão `sidePanel` (área extension). O popup abre o painel no clique de
Gravar (`chrome.sidePanel.open({ tabId })`, que exige o gesto do usuário).

## 7. Ata/Resumo via Claude CLI (Fase 7)

Gera a ata da reunião usando o **`claude` CLI** (assinatura Max do usuário — sem
API key, sem custo por token). Roda localmente o CLI; o Claude não é offline.

| Método | Rota | Corpo / Resposta |
|--------|------|------------------|
| POST | `/api/summary` | `{ "transcript": "Falante: fala\\n...", "model"?: "sonnet", "prompt"?: "..." }` → `{ "markdown": "..." }` |
| GET | `/api/summary/prompt` | → `{ "prompt": "..." }` (prompt padrão, para a UI editar) |

- O backend lê o prompt de `docs/PROMPT_ATA.md`, substitui `{{TRANSCRICAO}}` pela
  transcrição e executa `claude -p` (modelo padrão `sonnet`), passando o prompt
  por **stdin** (transcrições longas estouram o limite de argumento).
- `prompt` no corpo (opcional) substitui o padrão — vem das configurações da
  extensão (`ataPrompt`, localStorage; vazio = padrão). Se o prompt customizado
  não tiver `{{TRANSCRICAO}}`, a transcrição é anexada ao fim.
- A tela ⚙️ mostra o prompt **em uso** (o padrão vem de `GET /api/summary/prompt`)
  e mantém uma biblioteca de prompts nomeados em `ataPrompts` (localStorage,
  nome → texto); o seletor troca entre "Padrão do servidor" e os salvos.
- Requer o `claude` no PATH do processo do backend (autenticado no Max). Caminho
  configurável por env `CLAUDE_BIN`. Timeout generoso (~180s); erro → `{error}`.
- A review-ui monta `transcript` a partir dos segmentos exibidos + nomes
  customizados, chama `/api/summary`, renderiza o Markdown e oferece exportar:
  **copiar**, **.md**, **.html**, **.pdf** (PDF via `window.print()`).
