#!/usr/bin/env bash
# Configuração compartilhada do time de agentes. É "sourced" pelos scripts.
# Mantém tudo em um lugar só (DRY).

set -euo pipefail

# Raiz do repositório (árvore principal — onde o orquestrador trabalha).
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# Papéis dos agentes (ordem = ordem dos panes no tmux).
# Cada papel deriva: branch=agent/<papel>, worktree=<WT_PREFIX>-<papel>,
# charter=team/agents/<papel>.md
AGENTS=(backend extension review-ui)

# Onde criar as worktrees (irmãs do repo, fora dele).
WT_BASE="$(dirname "$REPO_DIR")"
WT_PREFIX="$WT_BASE/mtt"          # → mtt-backend, mtt-extension, mtt-review-ui

# tmux
SESSION="mtt"

# Onde guardamos o mapeamento papel→pane (preenchido pelo start.sh).
PANES_FILE="$REPO_DIR/team/.panes"

# Modelo dos workers (orquestrador roda em Opus na sua própria sessão).
WORKER_MODEL="${WORKER_MODEL:-sonnet}"

# Flags do claude nos panes.
#   Padrão: aceita edições de arquivo automaticamente, ainda pergunta em ações
#   sensíveis (bash arriscado). Para autonomia total (CI/uso sem supervisão),
#   exporte AUTONOMOUS=1 antes de rodar start.sh.
if [[ "${AUTONOMOUS:-0}" == "1" ]]; then
  CLAUDE_FLAGS="--dangerously-skip-permissions"
else
  CLAUDE_FLAGS="--permission-mode acceptEdits"
fi

# Caminho do binário claude (ajuste se necessário).
CLAUDE_BIN="${CLAUDE_BIN:-claude}"

# Helpers derivados (puros — sem efeito colateral).
branch_de()   { echo "agent/$1"; }
worktree_de() { echo "${WT_PREFIX}-$1"; }
charter_de()  { echo "team/agents/$1.md"; }
