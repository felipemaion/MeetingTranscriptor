#!/usr/bin/env bash
# Sobe o time na sessão tmux do projeto: uma worktree+branch por agente e um pane
# por agente na janela "agents", rodando o claude com o seu charter.
# Idempotente: rodar de novo só reaplica os títulos e recria o que faltar.
#
# Uso:
#   team/start.sh                # cria o que faltar
#   AUTONOMOUS=1 team/start.sh   # agentes sem prompt de permissão (cuidado)
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$HERE/config.sh"

command -v tmux >/dev/null   || { echo "tmux não encontrado"; exit 1; }
command -v "$CLAUDE_BIN" >/dev/null || { echo "claude não encontrado"; exit 1; }

garantir_worktrees() {
  echo "Garantindo worktrees e branches..."
  for role in "${AGENTS[@]}"; do
    local branch wt
    branch="$(branch_de "$role")"; wt="$(worktree_de "$role")"
    if [[ ! -d "$wt" ]]; then
      if git -C "$REPO_DIR" show-ref --verify --quiet "refs/heads/$branch"; then
        git -C "$REPO_DIR" worktree add "$wt" "$branch" >/dev/null
      else
        git -C "$REPO_DIR" worktree add -b "$branch" "$wt" main >/dev/null
      fi
      echo "  • $role: worktree criada em $wt (branch $branch)"
    fi
    # Traz a main (contratos/BOARD novos); se divergiu, deixa para o agente.
    git -C "$wt" merge --ff-only -q main 2>/dev/null \
      || echo "  ⚠ $role: $branch divergiu da main (sem fast-forward)"
  done
}

kickoff_de() {
  local role="$1"
  echo "Você é o agente '$role' do projeto MeetingTranscriptor (REPO_DIR=$REPO_DIR). \
Leia nesta ordem: CLAUDE.md, $(charter_de "$role"), docs/CONTRACTS.md, docs/BOARD.md. \
Trabalhe SOMENTE na sua área. Use TDD (teste primeiro). Faça commits atômicos no \
branch $(branch_de "$role"). Comece pela primeira tarefa não concluída do BOARD para \
o papel '$role' e me avise ao terminar cada tarefa."
}

criar_janela_agentes() {
  : > "$PANES_FILE"
  local first=1 role pane_id
  for role in "${AGENTS[@]}"; do
    if (( first )); then
      pane_id="$(tmux new-window -d -t "$SESSION" -n agents -P -F '#{pane_id}' -c "$(worktree_de "$role")")"
      first=0
    else
      pane_id="$(tmux split-window -d -t "$SESSION:agents" -P -F '#{pane_id}' -c "$(worktree_de "$role")")"
    fi
    echo "$role $pane_id" >> "$PANES_FILE"
    tmux send-keys -t "$pane_id" \
      "$CLAUDE_BIN $CLAUDE_FLAGS --model $WORKER_MODEL $(printf '%q' "$(kickoff_de "$role")")" Enter
    tmux select-layout -t "$SESSION:agents" tiled >/dev/null
  done
}

garantir_worktrees
tmux has-session -t "$SESSION" 2>/dev/null || tmux new-session -d -s "$SESSION" -c "$REPO_DIR"
if tmux list-panes -t "$SESSION:agents" >/dev/null 2>&1; then
  echo "Janela '$SESSION:agents' já existe — só reaplicando títulos."
else
  echo "Criando janela '$SESSION:agents'..."
  criar_janela_agentes
fi
aplicar_rotulos

# Piloto automático de autorização: janela própria (processo do tmux).
if ! tmux list-panes -t "$SESSION:autopilot" >/dev/null 2>&1; then
  tmux new-window -d -t "$SESSION" -n autopilot -c "$REPO_DIR" "$HERE/autopilot.sh"
  tmux set-window-option -t "$SESSION:autopilot" remain-on-exit on >/dev/null
fi

echo
echo "Pronto. Agentes: ${AGENTS[*]} — janela $SESSION:agents"
echo "Enviar tarefa:  team/send.sh <papel> \"<mensagem>\""
echo "Status:  team/status.sh    |    Encerrar:  team/stop.sh"
