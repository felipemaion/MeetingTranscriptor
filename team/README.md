# Time de Agentes — MeetingTranscriptor

Desenvolvimento paralelo com vários agentes Claude Code, cada um em um pane do
tmux e em sua própria **git worktree**. Eu (assistente principal) sou o
**orquestrador**.

## Papéis
| Papel | Área | Branch | Worktree |
|-------|------|--------|----------|
| backend | `server/**` (FastAPI sobre `transcrever/`) | `agent/backend` | `../mtt-backend` |
| extension | `extension/**` (captura MV3) | `agent/extension` | `../mtt-extension` |
| review-ui | `extension/src/review/**` (tela de revisão) | `agent/review-ui` | `../mtt-review-ui` |
| orchestrator | `team/`, `docs/`, integração | `main` | árvore principal |

Cada agente lê: `CLAUDE.md` (padrões) + `team/agents/<papel>.md` (missão) +
`docs/CONTRACTS.md` (interfaces) + `docs/BOARD.md` (tarefas).

## Comandos
```bash
team/start.sh                 # cria worktrees + sessão tmux + lança os agentes
AUTONOMOUS=1 team/start.sh     # idem, mas agentes sem prompt de permissão
tmux attach -t mtt            # ver os panes
team/send.sh backend "..."    # mandar uma tarefa/mensagem a um agente
team/watch.sh                 # ver quem está WORKING/WAITING(permissão)/IDLE
team/decide.sh backend yes    # orquestrador aprova/nega um pedido (yes|no)
team/status.sh                # panes + último commit/status por branch
team/stop.sh                  # encerra a sessão (mantém worktrees)
team/stop.sh --clean          # encerra e remove as worktrees (mantém branches)
```

## Como o trabalho flui
1. `team/start.sh` sobe tudo; cada agente começa pela 1ª tarefa do seu papel no
   `BOARD.md`, em **TDD** e **commits atômicos** no seu branch.
2. O orquestrador acompanha (`status.sh`), revisa o diff e **integra** na `main`
   com `git merge --no-ff agent/<papel>`.
3. Contratos mudam só via orquestrador (atualiza `docs/CONTRACTS.md`).

## Config
Tudo em `team/config.sh`: papéis, modelo dos workers (`WORKER_MODEL`, padrão
`sonnet`), prefixo das worktrees, flags do claude. Ajuste lá (DRY).

## Observações
- As worktrees não têm `.venv`. O agente **backend** usa o venv da árvore
  principal: `source ../whisper-transcriber/.venv/bin/activate`.
- `AUTONOMOUS=1` usa `--dangerously-skip-permissions`: só em ambiente confiável.
- Conflitos de merge são responsabilidade do orquestrador (áreas são disjuntas
  por design, então devem ser raros).
