# Board de Tarefas

Cada agente pega a **primeira tarefa não concluída** do seu papel. Marque `[x]`
ao terminar (commit feito e testes verdes) e avise o orquestrador.
Tarefas pequenas e atômicas de propósito.

Legenda: `[ ]` pendente · `[~]` em andamento · `[x]` concluída.

## backend (branch `agent/backend`)
- [x] B0. Scaffold do servidor: `server/app.py` (FastAPI), `requirements-server.txt`,
      `tests/server/` com pytest. Endpoint `GET /health` + teste.
- [x] B1. `POST /api/transcribe` aceita upload e cria job em memória (teste com
      `Transcritor` mockado). Retorna `job_id`.
- [x] B2. `GET /api/jobs/{id}` com status/stage/progress (teste).
- [x] B3. `GET /api/jobs/{id}/events` (SSE) ligando o `progress_hook` do
      `Transcritor` (teste com hook fake).
- [x] B4. `GET /api/jobs/{id}/result` devolvendo segmentos no shape do contrato.
- [x] B5. CORS para `chrome-extension://*` + tratamento de erro padronizado.
- [x] B6. README do servidor: como rodar (`uvicorn server.app:app`).

## extension (branch `agent/extension`)
- [x] E0. Scaffold Vite + @crxjs + TS + Manifest V3 + Vitest. `npm test` verde.
- [x] E1. Detecção de reunião do Meet por URL (função pura + teste).
- [x] E2. Content script confirma call ativa e detecta fim (lógica testável).
- [x] E3. Offscreen: capturar aba + mic e mixar (Web Audio) — funções puras de
      montagem do grafo testadas; integração mínima.
- [x] E4. Gravar com MediaRecorder e salvar no IndexedDB (camada de storage do
      contrato, com teste).
- [x] E5. Abrir a página de revisão ao encerrar + indicador de gravação.

## review-ui (branch `agent/review-ui`)
- [x] U0. Scaffold da página `extension/src/review/` (React + TS) + Vitest.
- [x] U1. Ler `?rec=<id>`, carregar gravação via storage (mock) e montar `<audio>`.
- [x] U2. Render por turnos com `Falante N:` + timestamp (agrupamento testado).
- [x] U3. Contagem de falantes no topo.
- [x] U4. Renomear falante (propaga + persiste) — testado.
- [x] U5. Clique na fala → toca o trecho; destaque do trecho ativo (testado).
- [x] U6. Botão Transcrever chamando o backend + barra de progresso (SSE).
- [x] U7. Exportar txt/srt/json.

## Dependências entre tarefas
- U6 depende de B1–B4 (API pronta). U1–U5 podem andar antes, usando mocks do
  contrato. E5 depende de E4 e da existência da página (U0).

---

# Fase 4 — Preview ao vivo (ver CONTRACTS.md §6)

## backend (branch `agent/backend`)
- [x] B7. `POST /api/stream/chunk`: transcreve o trecho com faster-whisper SEM
      diarização e devolve `{text, segments}` (start/end do trecho). Teste com
      `Transcritor`/modelo mockado. Estado de stream em memória.

## extension (branch `agent/extension`)
- [x] E6. Durante a gravação, fatiar o áudio em trechos de ~25 s e enviar a
      `/api/stream/chunk` acumulando o offset; expor os trechos recebidos
      (função pura de fatiamento/offset testada).
- [x] E7. Encerrar: ao fim da reunião, disparar `/api/transcribe` da gravação
      completa (passe final) e sinalizar a review-ui.

## review-ui (branch `agent/review-ui`)
- [x] U8. Exibir o preview ao vivo (texto provisório, sem falante) e **substituir**
      pelo transcript final diarizado quando chegar. Testar a reconciliação
      preview→final.

---

# Fase 5 — Teams/Zoom + polimento

## extension (branch `agent/extension`)
- [x] E8. Detecção de Teams (`teams.microsoft.com` / `teams.live.com`) por URL +
      DOM (função pura testada).
- [x] E9. Detecção de Zoom web (`*.zoom.us/wc/...`) por URL + DOM (testada).
- [x] E10. Mitigar eco aba+mic (ganhos/AEC) — função de montagem testada; opção
      "só aba" como fallback.

## review-ui (branch `agent/review-ui`)
- [x] U9. Polimento de UX: estados de carregando/erro/vazio e acessibilidade
      básica (testes dos estados).

# Fase 5b — Wiring MV3 (fazer a extensão rodar de verdade no Chrome)

Lacunas encontradas ao testar o build no Chrome: a lógica existe e os testes
(mockados) passam, mas faltam entradas de manifest/build para virar um pacote
executável ponta a ponta.

## extension (branch `agent/extension`)
- [x] E11. Documento offscreen: criar `offscreen.html` que hospeda
      `src/offscreen/index.ts`; `chrome.offscreen.createDocument` deve apontar
      para ele. Garantir que o build inclui `offscreen.html` no `dist/`.
- [x] E12. Página de revisão no pacote: declarar `src/review/index.html` como
      recurso da extensão (web_accessible_resources / input do build) para que o
      `reviewPage.ts` consiga abri-la. Confirmar que `dist/` contém o HTML da
      review. Manter o `?rec=<id>`.
- [x] E13. Manifest Teams/Zoom: adicionar `teams.microsoft.com`,
      `teams.live.com` e `*.zoom.us` em `host_permissions` e `content_scripts`,
      ligando a detecção E8/E9 já existente.
- [x] E14. Verificação: `npm run build` verde e `dist/` contém
      `offscreen.html` + a página de revisão. Teste que afirme que o manifest
      declara essas entradas.

# Fase 5c — Redesign da review (aprovado pelo usuário)

## review-ui (branch `agent/review-ui`)
- [x] U10. Transcrição densa estilo roteiro no app real: mostrar TODA a
      transcrição; rótulo `Falante N:` só quando o falante MUDA (em destaque), o
      resto flui como texto normal; timestamp discreto à esquerda; cada linha
      continua clicável (toca o trecho + destaca a ativa via useAudioSync).
      Estilo num CSS real (ex.: `src/review/review.css` importado pelo main).
      Atualizar/!ajustar testes do TranscriptView.
- [x] U11. Navegação entre reuniões: componente de lista (sidebar) lendo
      `listRecordings()` do storage (id, título, data, duração); selecionar abre
      a transcrição daquela gravação. Testes.
- [x] U12. Renomear falante deve PERSISTIR (o `useSpeakerNames` já grava no
      localStorage por reunião) — garantir que segue persistindo no layout novo
      e ao alternar de reunião. Teste cobrindo o fluxo novo.

# Fase 5d — Captura real no navegador (o que faltava para gravar de verdade)

Descoberto ao testar no Chrome: `src/offscreen/index.ts` estava vazio — as
peças (audioGraph, storage/recordings, chunkStream) existem e têm teste, mas
nunca foram ligadas. Nada captura/grava em runtime. Além disso, o `tabCapture`
do MV3 exige GESTO do usuário (clicar na extensão).

## extension (branch `agent/extension`)
- [x] E15. Popup com botão **Gravar / Parar** (estado por aba). Iniciar a
      gravação a partir do CLIQUE (gesto do usuário) — não automático — porque
      `tabCapture` exige gesto. Mostrar estado (gravando/parado). Teste da lógica.
- [x] E16. Service worker: ao iniciar, chamar
      `chrome.tabCapture.getMediaStreamId({ targetTabId })` e repassar o
      `streamId` ao offscreen; coordenar start/stop e o ciclo de vida do
      offscreen. Teste com `chrome` mockado.
- [x] E17. **`src/offscreen/index.ts` REAL**: receber `streamId`, obter o áudio
      da aba via `getUserMedia` (`chromeMediaSource: 'tab'`) + o microfone,
      mixar com `buildAudioGraph`, gravar com `MediaRecorder` (webm/opus) e, ao
      parar, salvar no IndexedDB via `saveRecording` (metadados do contrato).
- [x] E18. Ao parar/encerrar: abrir a review com o `recId` salvo e CONFIRMAR que
      a página encontra a gravação (fim-a-fim). Documentar o fluxo no README da
      extensão.

# Fase 5e — Auto-stop confiável + aviso de reunião

Início da gravação é manual (Chrome exige gesto para tabCapture). Mas o fim e a
detecção podem ser robustos via eventos de aba (não DOM).

## extension (branch `agent/extension`)
- [x] E19. Service worker observa a ABA gravada (reusar currentRecordingTabId):
      `chrome.tabs.onRemoved` → se a aba gravada fechar, parar a gravação
      (salvar + abrir review); `chrome.tabs.onUpdated` → se a aba sair de uma URL
      de reunião suportada, parar. Extrair a lógica de stop num helper reutilizável.
      TDD com `chrome` mockado (simular onRemoved/onUpdated).
- [x] E20. Aviso no ícone quando detecta reunião: ao receber `CALL_STARTED` de URL
      suportada e SEM gravação ativa, `chrome.action.setBadgeText({text:'REC?'})`
      + title "Clique para gravar"; limpar o badge ao iniciar/parar. TDD.
- [x] E21. Verificação obrigatória: `npm run typecheck` + `npm run build` verdes;
      conferir no dist que o SW registra os listeners de tabs. Documentar no README.

# Fase 7 — Ata/Resumo via Claude CLI (ver CONTRACTS.md §7)

Botão "Gerar ata" na revisão, usando o `claude` CLI (Max do usuário, sem API key).

## backend (branch `agent/backend`)
- [x] B8. `POST /api/summary` (CONTRACTS §7): lê docs/PROMPT_ATA.md, substitui
      `{{TRANSCRICAO}}`, executa `claude -p` (modelo padrão `sonnet`) passando o
      prompt por **stdin**, retorna `{markdown}`. Caminho do binário por env
      `CLAUDE_BIN` (default `claude`); timeout ~180s; erro → `{error}`. TDD com o
      subprocess MOCKADO (não chamar o CLI de verdade no teste). Atualizar README.

## review-ui (branch `agent/review-ui`)
- [x] U13. Botão **"Gerar ata"** na tela de revisão: monta `transcript` dos
      segmentos exibidos + nomes, chama `/api/summary`, renderiza o Markdown e
      oferece exportar **copiar / .md / .html / .pdf** (PDF via `window.print()`
      de uma view estilizada da ata). Estados loading/erro. TDD (fetch mockado).

# Fase 8 — Persistência e biblioteca de reuniões (ver CONTRACTS.md §3)

Pedido do usuário: reuniões e transcrições/atas salvas devem reaparecer ao
voltar; baixar o áudio; renomear a reunião; review melhorada; link no popup.

## review-ui (branch `agent/review-ui`)
- [x] U14. `patchRecording` no storage + campos `transcript`/`summary` no
      Recording. TDD com fake-indexeddb.
- [x] U15. Ao reabrir, hidratar transcrição e ata salvas (sem botão
      "Transcrever" nem re-chamar o backend); persistir ao gerar. TDD.
- [x] U16. Título da reunião editável (EditableTitle) que persiste e atualiza
      a sidebar; botão "Baixar áudio" (.webm) do blob. TDD.
- [x] U17. Polimento visual (tema/cartão/ações) + cabeçalho "Minhas Reuniões".
- [x] U18. Apagar reunião com confirmação; 2ª pergunta apaga o áudio
      (`deleteRecording`) ou mantém (`patchRecording` limpando transcript/summary).
      TDD dos dois caminhos.

## extension (branch `agent/extension`)
- [x] E22. Link "Minhas Reuniões" no popup → abre a review sem `?rec`
      (`openMeetingsPage`). TDD do helper.

# Fase 9 — Detecção/UX da gravação + correções

## extension (branch `agent/extension`)
- [x] E22. Popup mostra "✅ Microfone autorizado" quando a permissão já foi
      concedida (`getMicPermissionState` via Permissions API). TDD.
- [x] E23. Banner "🎙️ Reunião detectada — clique para gravar" na página +
      toast "🔴 Gravação iniciada" que some sozinho. TDD.
- [x] E24. Banner disparado por **URL** (`isSupportedMeetingUrl` compartilhado),
      não por DOM frágil do Meet; some na gravação; respeita o ✕ por sala. TDD.
- [x] E25. **Fix**: `web_accessible_resources` cobrindo Meet/Teams/Zoom —
      content_scripts consolidados num único entry; o content script (banner,
      indicador, detecção por DOM) voltou a rodar no Meet.

# Fase 10 — Correção de falantes + qualidade da diarização

Pedido após erro de identificação (gravação de áudio baixo).

## review-ui (branch `agent/review-ui`)
- [x] U19. Reatribuir falante por turno na transcrição (select por turno;
      cria falante novo); recalcula a lista e persiste a transcrição. TDD.
- [x] U20. Campo "Nº de falantes" antes de transcrever → min/max na diarização
      (`/api/transcribe`). TDD.
- [x] U21. Backup: exportar TODAS as reuniões (áudio+transcrição+ata+nomes) num
      `.json` e importar/restaurar (`getAllRecordings` + base64). Botões na
      sidebar. TDD do round-trip export/import.

## backend (branch `agent/backend`)
- [x] B9. Normaliza o volume (ffmpeg loudnorm → wav 16k mono) antes de
      transcrever/diarizar; falha graciosa; `NORMALIZE_AUDIO=0` desliga. TDD.

# Fase 11 — Diarização híbrida (canal + pyannote)

Pedido: com >2 falantes o app ainda identificava só 2. Diagnóstico (logs +
análise do áudio real): a separação por canal só distingue você × remotos; ao
pedir >2, o mix mono inteiro ia pro pyannote, que colapsava nas vozes dominantes.

## backend (branch `feat/identificacao-falantes`)
- [x] B10. `combinar_falantes` (função pura): junta canal (você=mic, último
      índice) + vozes remotas do pyannote (renumeradas contíguas); degrada para
      2 falantes se não houver subdivisão. TDD (8 casos).
- [x] B11. Diarização **híbrida** no `Transcritor`: estéreo + pedido >2 → pyannote
      roda SÓ no canal L (remotos isolados) com teto reduzido em 1 (reserva você)
      e `combinar_falantes` junta. Extrai `_executar_pyannote` (DRY com o caminho
      mono) e `_menos_um`. TDD de roteamento (whisperx mockado) + validação real
      no áudio da reunião (pyannote separou 3 remotos + você = 4).

## Fase 6 (opcional) — enrollment de voz
- [ ] adiado. Não iniciar sem aval do orquestrador.

---

# Fase 12 — Preview ao vivo de verdade (ver CONTRACTS.md §6.1)

A Fase 4 deixou só as peças (endpoint, `chunkStream.ts`, modo preview da
review); nada estava ligado. Agora: texto provisório no **painel lateral**
durante a gravação (~20–40 s de atraso), substituído pelo final diarizado.

## backend (branch `agent/backend`)
- [ ] B12. `transcrever_chunk` com modelo de preview em **cache** (carrega 1×;
      teste: duas chamadas ⇒ um load), `WHISPER_PREVIEW_MODEL` (padrão
      `large-v3-turbo`), faster-whisper direto, `vad_filter=True`; rota fora do
      event loop. Atualizar server/README (variável nova).

## extension (branch `agent/extension`)
- [ ] E26. Offscreen: 2º MediaRecorder reiniciado a cada 20 s, envio sequencial
      a `/api/stream/chunk` (reusar `chunkStream.ts`), timestamps absolutos,
      acumulado em memória, `PREVIEW_CHUNK` + resposta a `GET_PREVIEW`. Falha
      de rede não afeta a gravação. Lógica de fila/offset testada (pura).
- [ ] E27. Manifest: permissão `sidePanel` + `side_panel.default_path:
      src/review/live.html` (entrada no build); popup abre o painel ao Gravar.
      `npm run typecheck` + `npm run build` verdes.

## review-ui (branch `agent/review-ui`)
- [ ] U22. `src/review/live.html` + `LivePreview.tsx`: ao abrir pede
      `GET_PREVIEW`, ouve `PREVIEW_CHUNK`, lista texto com timestamp,
      autoscroll; vazio = "Aguardando o primeiro trecho (~20 s)…"; em
      `RECORDING_SAVED` mostra "Abrir revisão". Remover o gancho morto
      `window.__mttAddChunk`. Testes com mock fiel de `chrome.runtime`.

## orquestrador
- [ ] V12. Integrar e testar no Chrome numa reunião real (painel abre, texto
      chega, final substitui).
