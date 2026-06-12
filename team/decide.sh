#!/usr/bin/env bash
# O orquestrador responde a um pedido de permissão de um agente.
#
# Uso:
#   team/decide.sh <papel> yes        # aprova (seleciona "1. Yes")
#   team/decide.sh <papel> no         # nega (Esc — devolve o controle ao agente)
#   team/decide.sh <papel> key "..."  # envia teclas específicas (casos atípicos)
#
# A decisão (ponderar se autoriza) é do ORQUESTRADOR, não do usuário.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$HERE/config.sh"

role="${1:-}"; action="${2:-}"
[[ -n "$role" && -n "$action" ]] || { echo "Uso: team/decide.sh <papel> yes|no|key [teclas]"; exit 1; }
pane_id="$(awk -v r="$role" '$1==r{print $2}' "$PANES_FILE")"
[[ -n "$pane_id" ]] || { echo "Papel '$role' não encontrado."; exit 1; }

case "$action" in
  yes) tmux send-keys -t "$pane_id" "1"; tmux send-keys -t "$pane_id" Enter ;;
  no)  tmux send-keys -t "$pane_id" Escape ;;
  key) tmux send-keys -t "$pane_id" "${3:?teclas faltando}" ;;
  *)   echo "Ação inválida: $action (use yes|no|key)"; exit 1 ;;
esac
echo "→ '$role' (pane $pane_id): $action"
