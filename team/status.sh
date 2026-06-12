#!/usr/bin/env bash
# Mostra o estado do time: panes ativos e o último commit/status de cada branch.
#
# Uso:  team/status.sh
#
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$HERE/config.sh"

echo "== Sessão tmux =="
if tmux has-session -t "$SESSION" 2>/dev/null; then
  tmux list-panes -t "$SESSION:agents" -F '  #{pane_title}: #{pane_id} (#{pane_current_command})'
else
  echo "  (sessão '$SESSION' não está ativa)"
fi

echo
echo "== Branches dos agentes =="
for role in "${AGENTS[@]}"; do
  wt="$(worktree_de "$role")"
  branch="$(branch_de "$role")"
  if [[ -d "$wt" ]]; then
    last="$(git -C "$wt" log -1 --pretty='%h %s' 2>/dev/null || echo '(sem commits)')"
    dirty="$(git -C "$wt" status --porcelain | wc -l | tr -d ' ')"
    printf "  %-12s %-16s %s  [%s alterações pendentes]\n" "$role" "$branch" "$last" "$dirty"
  else
    printf "  %-12s (worktree ausente)\n" "$role"
  fi
done
