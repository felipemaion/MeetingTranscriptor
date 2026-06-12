# MeetingTranscriptor — Plano do Plugin Chrome

Documento de planejamento. Sem código de produção ainda — define arquitetura,
fluxo de uso, fases de entrega e decisões em aberto.

## 1. Objetivo

Plugin de Chrome que:
1. **Detecta automaticamente** reuniões (Google Meet, Microsoft Teams, Zoom web).
2. **Grava o áudio** da reunião (áudio da aba + microfone, mixados).
3. Ao encerrar, leva o usuário a uma **tela de transcrição** do áudio salvo.
4. Transcreve **localmente** (reusa o `transcrever` atual: WhisperX +
   faster-whisper + pyannote) com **identificação de falantes**.
5. Exibe a transcrição como **`Falante #id:`**, com nomes **editáveis**.
6. **Clicar no texto toca o trecho** correspondente do áudio original.
7. Mostra a **quantidade de falantes** detectados.

### Decisões já tomadas (com o usuário)
- **Captura:** áudio da aba (`tabCapture`) **+ microfone** (`getUserMedia`),
  misturados via Web Audio API.
- **Transcrição:** **backend local** (FastAPI) reusando o pacote `transcrever`.
- **Automação:** auto-gravar ao detectar a reunião; **preview de texto ao vivo**
  durante a reunião; **diarização precisa no passe final** ao encerrar.

## 2. Por que diarização boa é "no fim" (e não 100% ao vivo)

`pyannote` agrupa falantes comparando **todo** o áudio (clustering global das
vozes). Ao vivo, processando em pedaços, esse agrupamento global ainda não
existe: rótulos atribuídos no minuto 3 podem ser remapeados no minuto 40. Logo:

- **Transcrição de texto ao vivo:** viável (Whisper em chunks rolantes).
- **Rótulos de falante confiáveis:** etapa **final**, sobre o áudio completo.

**Estratégia híbrida adotada:**
- Durante a reunião → chunks de ~20–30 s vão ao backend → texto aparece como
  *preview* (sem rótulo confiável, ou rótulo provisório por VAD/turno).
- Ao encerrar → passe completo com diarização global → `Falante #id:` definitivo,
  que substitui/reconcilia o preview.

## 3. Arquitetura

```
┌──────────────────────── Chrome Extension (MV3) ────────────────────────┐
│                                                                        │
│  content script         service worker (bg)        offscreen document  │
│  • detecta call UI  ──►  • orquestra ciclo    ──►   • tabCapture + mic  │
│  • indicador "REC"       de gravação                • mixagem (WebAudio)│
│  • detecta fim da        • abre a tela de           • MediaRecorder     │
│    reunião               revisão                      (webm/opus chunks)│
│                                                     • grava p/ IndexedDB│
│                                                                        │
│  popup (ação)                              página de revisão (nova aba) │
│  • start/stop manual                       • player + transcrição       │
│  • status / settings                       • Falante #id editável       │
│                                            • clique no texto → áudio     │
└────────────────────────────────────────────────────────────────────────┘
                                   │  HTTP (localhost) multipart + SSE
                                   ▼
┌──────────────────── Backend local (FastAPI) ───────────────────────────┐
│  POST /transcrever (async, retorna job_id)                             │
│  GET  /jobs/{id}    (SSE: progresso load/transcribe/align/diarize/done)│
│  GET  /jobs/{id}/resultado  (segmentos JSON: start/end/text/speaker)   │
│  POST /stream/chunk (opcional: preview ao vivo, sem diarização)        │
│  → embrulha transcrever.transcriber.Transcritor                        │
└────────────────────────────────────────────────────────────────────────┘
```

### Por que esses componentes (restrições do Manifest V3)
- **Service workers do MV3 não acessam mídia** (`getUserMedia`, `MediaRecorder`).
  Por isso a gravação vive num **offscreen document** (`chrome.offscreen`).
- **`chrome.tabCapture`** captura o áudio da aba ativa (vozes dos participantes).
- **`getUserMedia({audio})`** captura o microfone (sua voz).
- **Web Audio API** mixa as duas streams:
  `MediaStreamSource(tab) + MediaStreamSource(mic) → GainNodes → MediaStreamDestination`
  → uma única stream para o `MediaRecorder`.
- **IndexedDB** guarda o áudio (chunks podem passar de centenas de MB;
  `chrome.storage` é pequeno demais). Metadados (título, URL, data, duração,
  mapa de falantes) também ficam no IndexedDB.

## 4. Detecção automática de reunião

Camada dupla (URL + DOM) para robustez:
- **URL (service worker, `tabs.onUpdated`):**
  - Meet: `https://meet.google.com/<id>` (id no formato `xxx-xxxx-xxx`).
  - Teams: `teams.microsoft.com` / `teams.live.com` (rotas de call).
  - Zoom web: `*.zoom.us/wc/<id>/...`.
- **DOM (content script):** confirma reunião **ativa** (botões de mic/câmera/
  "sair") e detecta **fim** (clique em "sair", sumiço da UI de call, aba fechada).
  Evita gravar a sala de espera/lobby.

Ao confirmar reunião ativa → service worker dispara gravação e mostra indicador.

## 5. Fluxo de uso (UX)

1. Usuário entra numa reunião → plugin detecta → **badge "REC"** + aviso discreto
   "Gravando áudio desta reunião" (consentimento visível).
2. (Opcional) painel lateral/popup mostra **texto ao vivo** chegando.
3. Reunião termina → gravação para automaticamente → **abre a aba de revisão**.
4. Aba de revisão: botão **"Transcrever"** (passe completo c/ diarização).
   Barra de progresso via SSE (load → transcribe → align → diarize → done).
5. Resultado renderizado:
   - Lista de turnos: **`Falante 1:` / `Falante 2:` …** + timestamp.
   - **`N falantes detectados`** no topo.
   - Campo para **renomear** cada falante (Falante 1 → "Felipe");
     a troca propaga para todas as falas daquele id.
   - **Clique numa fala** → player pula para `start` e toca; trecho ativo é
     destacado conforme o áudio avança (`timeupdate`); destaque por palavra
     possível usando timestamps de palavra do WhisperX.
6. Exportar: copiar, `.txt`, `.srt`, `.json` (reusa `transcrever/formatters.py`).

## 6. Backend local — reuso do que já existe

O passe final é praticamente o pipeline atual:
- `transcrever.transcriber.Transcritor` já produz `segmentos` com
  `start/end/text/speaker/words` e `falantes_detectados` — exatamente o que a UI
  precisa.
- `transcrever.formatters` já gera txt/srt/vtt/json.
- **A fazer no backend:**
  - App FastAPI fino (`server/app.py`) embrulhando `Transcritor`.
  - Fila de jobs assíncrona + `progress_hook` exposto via **SSE**.
  - **CORS** liberando a origem da extensão (`chrome-extension://<id>`).
  - Aceitar `webm/opus` no upload (o `whisperx.load_audio` usa ffmpeg → ok).
  - Token HF já resolvido (correção do login cacheado já aplicada no core).

## 7. Identificação e mapeamento de falantes

- pyannote retorna `SPEAKER_00`, `SPEAKER_01`… → UI mapeia para
  `Falante 1`, `Falante 2`…
- Renomear é **local** (IndexedDB), reaproveitando o parâmetro `--mapeamento`
  que o CLI já entende (`SPEAKER_00=Felipe,...`).
- **Futuro (fase 4+):** enrollment de voz — gravar uma amostra rotulada por
  pessoa e auto-atribuir nomes em reuniões futuras (embeddings de falante).

## 8. Fases de entrega

| Fase | Entrega | Resultado verificável |
|------|---------|------------------------|
| **0** | Backend FastAPI embrulhando `Transcritor` + SSE de progresso | `curl` envia m4a → recebe JSON com falantes |
| **1** | Extensão MV3 mínima: detectar Meet, gravar aba+mic, salvar em IndexedDB | Gravação `.webm` baixável após uma call de teste |
| **2** | Tela de revisão: player + transcrição `Falante #id:` + clique→áudio | Transcreve a gravação da fase 1 e navega pelo áudio clicando |
| **3** | Renomear falantes, exportar (txt/srt/json), contagem de falantes | Renomeia e exporta corretamente |
| **4** | Preview de texto ao vivo (chunks rolantes) + reconciliação no fim | Texto aparece durante a call; rótulos certos ao encerrar |
| **5** | Teams + Zoom (detecção/seletores), polimento UX, indicadores | Funciona nas 3 plataformas |
| **6** *(opc.)* | Enrollment de voz p/ auto-nomear falantes recorrentes | Reconhece "Felipe" automaticamente |

## 9. Riscos e pontos de atenção

- **Privacidade/legalidade:** gravar reunião pode exigir consentimento dos
  participantes (varia por jurisdição). Manter indicador visível e, idealmente,
  um aviso configurável. Áudios ficam **100% locais**.
- **`tabCapture`** captura a aba **ativa**; trocar de aba durante a call exige
  cuidado (capturar por `tabId` fixo no início, não "aba ativa atual").
- **Eco/duplo áudio:** se o Meet devolver sua própria voz na aba **e** o mic
  captar de novo → eco. Mitigar com ganhos/AEC ou opção "só aba".
- **Teams/Zoom desktop (apps nativos):** o plugin só cobre as versões **web**.
  Apps nativos exigiriam captura de áudio do sistema (fora do escopo do Chrome).
- **Reuniões longas:** áudio grande em IndexedDB + tempo de processamento no
  passe final (CPU). Considerar `compute_type` e modelo configuráveis.
- **Custo de CPU do preview ao vivo:** rodar Whisper contínuo consome máquina;
  manter como opção ligável.

## 10. Stack proposta

- **Extensão:** Manifest V3, TypeScript, Vite + `@crxjs/vite-plugin`.
- **UI de revisão:** React + Web Audio/`<audio>` (ou Wavesurfer.js para waveform
  e clique-no-tempo).
- **Backend:** FastAPI + Uvicorn, reusando `transcrever/`.
- **Armazenamento:** IndexedDB (idb) na extensão.
```
```
