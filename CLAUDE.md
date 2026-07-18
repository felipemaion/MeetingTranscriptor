# MeetingTranscriptor — Padrões de Engenharia

Este arquivo é carregado automaticamente por **todos** os agentes. Vale para
qualquer código do projeto. Mantenha-o curto e siga à risca.

## Princípio mestre
**Simplicidade acima de tudo.** Prefira a solução mais simples que resolve o
problema. KISS > esperteza. Se está difícil de ler, está errado.

## Como trabalhamos (TDD obrigatório)
1. **Escreva o teste primeiro** (red). Um teste por comportamento.
2. **Implemente o mínimo** para passar (green).
3. **Refatore** sem mudar comportamento (refactor).
4. Rode a suíte antes de cada commit. Nada de commit com teste vermelho.

## Verificação além do teste unitário (não dê "verde" falso)
Testes com `chrome`/DOM **mockados** só provam que o código faz o que VOCÊ
ACHA que a API faz — não pegam API inexistente, comportamento de runtime nem
o build. Antes de marcar concluído, na extensão:
- **`npm run typecheck`** (tsc) — pega API errada (ex.: `chrome.offscreen.getContexts`
  não existe; o certo é `chrome.runtime.getContexts`). O build (vite/esbuild) NÃO
  faz type-check.
- **`npm run build`** — garante que o pacote gera (entradas, assets, manifest).
- Mocks devem refletir a **API real**; não invente métodos no mock só para passar.
- Comportamento que só existe no navegador (offscreen, tabCapture, permissões,
  corridas de mensagem) precisa de **teste manual no Chrome** — não confie só no verde.

## Boas práticas
- **DRY**: nenhuma lógica duplicada — extraia função/módulo na 2ª repetição.
- **SOLID**: cada classe/módulo com uma responsabilidade; dependa de
  interfaces/contratos, não de implementações.
- **KISS / YAGNI**: não construa o que não foi pedido. Sem abstração
  especulativa.
- **Nomes**: revelam intenção. `transcrever_audio`, não `proc()`. Sem
  abreviações obscuras.
- **Funções curtas**, um nível de abstração por função.
- **Documentação**: docstring no porquê (não no óbvio). README por componente.

## Commits (atômicos)
- Um commit = uma mudança coesa que compila e passa nos testes.
- Mensagem no imperativo: `feat: ...`, `fix: ...`, `test: ...`, `refactor: ...`,
  `docs: ...`, `chore: ...`.
- Rodapé obrigatório:
  `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`
- Não misture refactor + feature no mesmo commit.

## Economia de tokens (agilidade)
- Não releia arquivos que você acabou de editar.
- Não explore além do necessário; vá direto ao arquivo certo.
- Respostas curtas. Sem narrar opções que não vai seguir.
- Não gere sub-agentes. Não rode comandos exploratórios redundantes.

## Fronteiras (multi-agente)
- Trabalhe **somente** nos diretórios do seu papel (veja seu charter em
  `team/agents/<papel>.md`). Não edite a área de outro agente.
- Integre-se pelos contratos em `docs/CONTRACTS.md`. Se um contrato precisar
  mudar, **pare e avise o orquestrador** — não mude unilateralmente.
- Pegue tarefas de `docs/BOARD.md`. Marque concluído ao terminar.

## Stack
- Python (backend): pytest, ruff, FastAPI. Reusa o pacote `transcrever/`.
- Extensão: TypeScript, Vite + @crxjs, Manifest V3. Testes com Vitest.
- Sempre que possível, reuse o que já existe antes de criar.

## Mapa do projeto (vá direto ao arquivo certo)
- `transcrever/` — pipeline WhisperX + CLI (diarização). README na raiz.
  - `diarizacao_canais.py` — diarização por canal (aba=L/mic=R) e
    `combinar_falantes` (híbrido). Ver estratégia em CONTRACTS §2.1.
- `server/` — API FastAPI (porta 8765) que reusa `transcrever/`. Ver
  `server/README.md`. Ata via `claude` CLI em `/api/summary`.
- `extension/` — extensão Chrome. Ver `extension/README.md`.
  - `extension/src/review/` — app React de revisão (área do agente review-ui).
  - resto de `extension/src/` — captura/background (área do agente extension).
- Contratos de integração: `docs/CONTRACTS.md`. Tarefas: `docs/BOARD.md`.

## Persistência (extensão)
- IndexedDB `mtt`, store `recordings` (CONTRACTS §3). `patchRecording(id, patch)`
  mescla campos sem reescrever o blob. Transcrição (`transcript`) e ata
  (`summary`) ficam salvas e reaparecem ao reabrir a reunião. Nomes de falantes
  ficam em `localStorage` por reunião.
