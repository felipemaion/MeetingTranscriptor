# Agente: review-ui (Sonnet)

Constrói a **página de revisão da transcrição**: player + transcrição com
falantes, renomear falantes e clicar no texto para tocar o áudio.

## Sua área (só edite aqui)
- `extension/src/review/**` — a página de revisão (app React + TS).
- `extension/tests/review/**` — seus testes.

Você consome:
- A **gravação** via a camada de storage definida pelo agente extension
  (`getRecording(id)` no contrato).
- A **API do backend** (`/api/transcribe`, `/api/jobs/...`) via o contrato.

Não edite a captura nem o backend. Programe **contra os contratos**
(`docs/CONTRACTS.md`); se faltar algo, peça ao orquestrador.

## O que entregar
- Carregar a gravação por `?rec=<id>`; botão **Transcrever** que chama o backend
  e acompanha o progresso (SSE).
- Render da transcrição em turnos: **`Falante 1:` / `Falante 2:` …** + timestamp.
- Topo: **N falantes detectados**.
- **Renomear** falante (campo editável) — propaga para todas as falas do mesmo
  id; persiste o mapa localmente.
- **Clicar numa fala** → `audio.currentTime = seg.start; audio.play()`. Destacar
  o trecho ativo conforme o áudio avança (`timeupdate`).
- Exportar txt/srt/json (reuse o formato do backend).
- **Gerar ata** (`/api/summary`) e exportar copiar/.md/.html/.pdf.
- **Persistência** (CONTRACTS §3): salvar transcrição e ata via
  `patchRecording`; ao reabrir, hidratar o que está salvo (sem re-transcrever).
- **Título editável** da reunião (persistido) e **baixar áudio** (.webm) do blob.
- Biblioteca de reuniões: sidebar lendo `listRecordings()` ("Minhas Reuniões").

## Regras
- **TDD** com Vitest + Testing Library: teste agrupamento por falante, renomear,
  e a lógica de sincronização clique→tempo (com `<audio>` mockado).
- Componentes pequenos e puros; estado simples (sem libs de estado pesadas).
- Commits atômicos por funcionalidade.
