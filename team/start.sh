#!/usr/bin/env bash
# Sobe o time: cria uma worktree+branch por agente e lança cada um em um pane
# do tmux, rodando o claude com o seu charter. Idempotente — pode rodar de novo.
#
# Uso:
#   team/start.sh            # cria/anexa a sessão e os agentes
#   AUTONOMOUS=1 team/start.sh   # agentes sem prompt de permissão (cuidado)
#
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$HERE/config.sh"

command -v tmux >/dev/null   || { echo "tmux não encontrado"; exit 1; }
command -v "$CLAUDE_BIN" >/dev/null || { echo "claude não encontrado"; exit 1; }

# Se a sessão já existe, apenas anexa.
if tmux has-session -t "$SESSION" 2>/dev/null; then
  echo "Sessão '$SESSION' já existe. Anexando..."
  exec tmux attach -t "$SESSION"
fi

echo "Garantindo worktrees e branches..."
git -C "$REPO_DIR" rev-parse --is-inside-work-tree >/dev/null
for role in "${AGENTS[@]}"; do
  branch="$(branch_de "$role")"
  wt="$(worktree_de "$role")"
  if [[ -d "$wt" ]]; then
    echo "  • $role: worktree já existe ($wt)"
    continue
  fi
  if git -C "$REPO_DIR" show-ref --verify --quiet "refs/heads/$branch"; then
    git -C "$REPO_DIR" worktree add "$wt" "$branch" >/dev/null
  else
    git -C "$REPO_DIR" worktree add -b "$branch" "$wt" main >/dev/null
  fi
  echo "  • $role: worktree criada em $wt (branch $branch)"
done

# Recria o mapeamento papel→pane.
: > "$PANES_FILE"

echo "Criando sessão tmux '$SESSION'..."
# Pane 0 = monitor/orquestrador (apenas um shell na árvore principal).
tmux new-session -d -s "$SESSION" -n agents -c "$REPO_DIR"
tmux select-pane -t "$SESSION:agents.0" -T "orchestrator(monitor)"

# Um pane por agente.
for role in "${AGENTS[@]}"; do
  wt="$(worktree_de "$role")"
  charter="$(charter_de "$role")"
  pane_id="$(tmux split-window -t "$SESSION:agents" -P -F '#{pane_id}' -c "$wt")"
  tmux select-pane -t "$pane_id" -T "$role"
  echo "$role $pane_id" >> "$PANES_FILE"

  kickoff="Você é o agente '$role' do projeto MeetingTranscriptor (REPO_DIR=$REPO_DIR). \
Leia nesta ordem: CLAUDE.md, $charter, docs/CONTRACTS.md, docs/BOARD.md. \
Trabalhe SOMENTE na sua área. Use TDD (teste primeiro). Faça commits atômicos no \
branch $(branch_de "$role"). Comece pela primeira tarefa não concluída do BOARD para \
o papel '$role' e me avise ao terminar cada tarefa."

  # Lança o claude no pane com o kickoff como primeira mensagem.
  tmux send-keys -t "$pane_id" \
    "$CLAUDE_BIN $CLAUDE_FLAGS --model $WORKER_MODEL $(printf '%q' "$kickoff")" Enter

  tmux select-layout -t "$SESSION:agents" tiled >/dev/null
done

# Rótulo fixo (nome + função) na borda de cada pane.
orch_pane="$(tmux list-panes -t "$SESSION:agents" -F '#{pane_id} #{pane_index}' | awk '$2==0{print $1}')"
aplicar_rotulos "$orch_pane"

# Piloto automático de autorização: janela própria, persistente com a sessão.
# Roda como processo do tmux (não morre com o ciclo de vida do orquestrador).
tmux new-window -t "$SESSION" -n autopilot -c "$REPO_DIR" "$HERE/autopilot.sh"
tmux set-window-option -t "$SESSION:autopilot" remain-on-exit on >/dev/null

tmux select-pane -t "$SESSION:agents.0"
echo
echo "Pronto. Agentes: ${AGENTS[*]}"
echo "Anexe com:  tmux attach -t $SESSION"
echo "Enviar tarefa a um agente:  team/send.sh <papel> \"<mensagem>\""
echo "Status:  team/status.sh    |    Encerrar:  team/stop.sh"
