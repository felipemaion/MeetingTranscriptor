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
# Sessão tmux do projeto (o orquestrador roda nela); o time vive na janela "agents".
SESSION="whisper-transcriber"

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

# Atraso (s) entre digitar o texto e enviar o Enter. Necessário: enviar texto e
# Enter colados faz a TUI do claude (e às vezes o shell) perder o Enter, deixando
# a mensagem presa no campo. Ajustável por ambiente.
SUBMIT_DELAY="${SUBMIT_DELAY:-0.5}"

# Envia uma mensagem a um pane DE FORMA CONFIÁVEL: digita o texto literal
# (-l, sem interpretar especiais), espera, e só então confirma com Enter.
# É o único caminho para falar com um agente/console — use sempre este.
tmux_submit() {  # $1 = pane id/alvo   $2 = texto
  tmux send-keys -t "$1" -l -- "$2"
  sleep "$SUBMIT_DELAY"
  tmux send-keys -t "$1" Enter
}

# Helpers derivados (puros — sem efeito colateral).
branch_de()   { echo "agent/$1"; }
worktree_de() { echo "${WT_PREFIX}-$1"; }
charter_de()  { echo "team/agents/$1.md"; }

# Título de borda no padrão global: "#painel · projeto · função (modelo) · tarefa".
# Papel/modelo/tarefa ficam em opções do pane (o claude sobrescreve pane_title).
BORDER_FORMAT=' ###{pane_index} · #{session_name} · #{?@papel,#{@papel},#{pane_title}}#{?@modelo, (#{@modelo}),}#{?@tarefa, · #{@tarefa},} '

pane_de() { awk -v r="$1" '$1==r{print $2}' "$PANES_FILE"; }

# Atualiza a tarefa mostrada na borda do pane de um papel.
set_tarefa() {  # $1 = papel  $2 = tarefa
  tmux set -p -t "$(pane_de "$1")" @tarefa "$2"
}

# Aplica os títulos de borda na janela de agentes (idempotente; nunca com -g).
aplicar_rotulos() {
  tmux set-window-option -t "$SESSION:agents" pane-border-status top >/dev/null
  tmux set-window-option -t "$SESSION:agents" pane-border-format "$BORDER_FORMAT" >/dev/null
  while read -r role pane_id; do
    [[ -n "$role" ]] || continue
    tmux set -p -t "$pane_id" @papel "$role"
    tmux set -p -t "$pane_id" @modelo "$WORKER_MODEL"
  done < "$PANES_FILE"
}
