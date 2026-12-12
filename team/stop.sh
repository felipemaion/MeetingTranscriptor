#!/usr/bin/env bash
# Encerra o time: fecha as janelas "agents" e "autopilot" da sessão do projeto.
# NÃO mata a sessão (o orquestrador roda nela).
#
# Uso:  team/stop.sh            # fecha as janelas (worktrees ficam)
#       team/stop.sh --clean    # também remove as worktrees
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$HERE/config.sh"

for w in agents autopilot; do
  tmux kill-window -t "$SESSION:$w" 2>/dev/null && echo "Janela '$SESSION:$w' fechada." || true
done
rm -f "$PANES_FILE"

if [[ "${1:-}" == "--clean" ]]; then
  echo "Removendo worktrees (branches preservados)..."
  for role in "${AGENTS[@]}"; do
    wt="$(worktree_de "$role")"
    if [[ -d "$wt" ]]; then
      git -C "$REPO_DIR" worktree remove "$wt" --force && echo "  • removida: $wt"
    fi
  done
  git -C "$REPO_DIR" worktree prune
fi
