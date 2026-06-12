#!/usr/bin/env bash
# Vigia os panes dos agentes e classifica cada um:
#   WORKING  - processando (spinner ativo)
#   WAITING  - parado pedindo PERMISSÃO (o orquestrador deve decidir)
#   IDLE     - prompt livre (terminou / aguardando instrução)
# Para os WAITING, imprime o trecho do pedido para o orquestrador avaliar.
#
# Uso:  team/watch.sh
#
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$HERE/config.sh"

[[ -f "$PANES_FILE" ]] || { echo "Sem panes. Rode team/start.sh."; exit 1; }

while read -r role pane_id; do
  [[ -n "$role" ]] || continue
  dump="$(tmux capture-pane -t "$pane_id" -p 2>/dev/null || echo '')"
  if grep -qE "Do you want|❯ *[0-9]\.|│ *[0-9]\. *(Yes|Sim|No|Não)" <<<"$dump"; then
    state="WAITING"
  elif grep -qE "esc to interrupt|· .*tokens\)|Esc to interrupt" <<<"$dump"; then
    state="WORKING"
  else
    state="IDLE"
  fi
  printf '═══ %-10s %-4s %s\n' "$role" "$pane_id" "$state"
  if [[ "$state" == "WAITING" ]]; then
    # Mostra o pedido de permissão (últimas linhas não vazias) para decisão.
    grep -vE '^\s*$' <<<"$dump" | tail -22 | sed 's/^/    /'
    echo
  fi
done < "$PANES_FILE"
