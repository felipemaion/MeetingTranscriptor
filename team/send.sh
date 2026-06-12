#!/usr/bin/env bash
# Envia uma mensagem/tarefa para o pane de um agente (orquestrador → agente).
#
# Uso:  team/send.sh <papel> "<mensagem>"
# Ex.:  team/send.sh backend "Comece a tarefa B1 do BOARD."
#
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$HERE/config.sh"

role="${1:-}"; msg="${2:-}"
[[ -n "$role" && -n "$msg" ]] || { echo "Uso: team/send.sh <papel> \"<mensagem>\""; exit 1; }
[[ -f "$PANES_FILE" ]] || { echo "Sem panes. Rode team/start.sh primeiro."; exit 1; }

pane_id="$(awk -v r="$role" '$1==r{print $2}' "$PANES_FILE")"
[[ -n "$pane_id" ]] || { echo "Papel '$role' não encontrado. Papéis: ${AGENTS[*]}"; exit 1; }

# Digita a mensagem e envia (Enter separado garante o submit no prompt do claude).
tmux send-keys -t "$pane_id" "$msg"
tmux send-keys -t "$pane_id" Enter
echo "→ enviado para '$role' (pane $pane_id)"
