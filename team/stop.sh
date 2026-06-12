#!/usr/bin/env bash
# Encerra o time. Por padrão só mata a sessão tmux (preserva worktrees/branches).
# Use --clean para também remover as worktrees (os branches são mantidos).
#
# Uso:  team/stop.sh [--clean]
#
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$HERE/config.sh"

if tmux has-session -t "$SESSION" 2>/dev/null; then
  tmux kill-session -t "$SESSION"
  echo "Sessão '$SESSION' encerrada."
else
  echo "Sessão '$SESSION' não estava ativa."
fi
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
