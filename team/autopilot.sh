#!/usr/bin/env bash
# Piloto automático de autorização: vigia os panes dos agentes e responde aos
# pedidos de permissão SOZINHO, segundo a política do orquestrador.
#
#   ALLOW  (auto-aprova) → comandos de dev seguros e esperados (testes, git da
#           própria worktree, instalar deps, build...). Prefere "não perguntar
#           de novo" quando a opção existe, para reduzir prompts futuros.
#   DENY   (auto-nega)   → ações perigosas/fora de escopo (rm -rf, push, sudo,
#           rede externa, --force/--hard...).
#   REVIEW (deixa para o orquestrador humano) → qualquer coisa que não casa em
#           nenhuma das listas. Não age; apenas registra para decisão manual.
#
# Roda em background e morre junto com a sessão tmux. Custo de tokens = zero.
# Uso:  team/autopilot.sh   (normalmente via run_in_background)
#
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$HERE/config.sh"
# config.sh liga 'set -euo'; o daemon trata falhas na mão e precisa sobreviver a
# elas (grep sem match, var "vazia"...). Compatível com bash 3.2 do macOS.
set +e +u

INTERVAL="${AUTOPILOT_INTERVAL:-4}"          # segundos entre varreduras
LOG="$REPO_DIR/team/autopilot.log"
MAX_LOOPS="${AUTOPILOT_MAX:-0}"              # 0 = infinito; >0 = para após N voltas (debug)
loops=0

# Comandos seguros e esperados para os papéis deste projeto.
ALLOW_RE='(npm (install|ci|test|run|uninstall|exec|update)|pnpm |yarn |npx |vitest|python -m pytest|pytest|ruff|tsc|vite build|node |mkdir |touch |git (add|commit|status|diff|log|show|branch|switch|checkout|restore|stash|rm |config)|cat |ls |head |tail |sed -n|grep |awk |mv |cp |chmod \+x|echo |printf )'
# Ações que o orquestrador nunca autoriza automaticamente.
DENY_RE='(rm -rf|rm -fr| sudo |git push|push --|--force|force-with-lease|reset --hard|clean -fd|chmod 777|curl |wget |mkfs|dd if=|:\(\)\s*\{|>/dev/sd|killall|pkill )'

classificar() {  # $1 = texto do comando
  if grep -qiE "$DENY_RE"  <<<"$1"; then echo deny; return; fi
  if grep -qiE "$ALLOW_RE" <<<"$1"; then echo allow; return; fi
  echo review
}

registrar() {  # $1 = linha — mostra na janela 'autopilot' E grava no log
  echo "$1" | tee -a "$LOG"
}

echo "════════════════════════════════════════════════════════════"
echo "  AUTOPILOT — autorização automática dos agentes"
echo "  ALLOW = dev seguro · DENY = perigoso · REVIEW = orquestrador"
echo "  Política: ALLOW_RE/DENY_RE no topo de team/autopilot.sh"
echo "════════════════════════════════════════════════════════════"
registrar "[autopilot] iniciado $(date '+%H:%M:%S') — intervalo ${INTERVAL}s"

# Dedupe de REVIEW por arquivo temporário (bash 3.2 não tem array associativo).
REVIEW_STATE_DIR="${TMPDIR:-/tmp}/mtt_autopilot"
mkdir -p "$REVIEW_STATE_DIR"

while tmux list-panes -t "$SESSION:agents" >/dev/null 2>&1; do
  while read -r role pane_id; do
    [[ -n "$role" ]] || continue
    # -S -60: inclui scrollback, pois o cabeçalho "Bash command" costuma rolar
    # para fora da área visível em prompts com comando/saída longos.
    dump="$(tmux capture-pane -t "$pane_id" -p -S -60 2>/dev/null || true)"
    grep -q "Do you want to proceed?" <<<"$dump" || continue

    # Extrai o trecho do comando (entre o cabeçalho do tool e a pergunta).
    cmd="$(awk '/Bash command|Edit file|Write file|requires approval/{f=1;next} /Do you want to proceed\?/{f=0} f' <<<"$dump" | tr '\n' ' ' | sed 's/  */ /g')"
    verdict="$(classificar "$cmd")"
    has_opt2=0; if grep -qiE "don.t ask again" <<<"$dump"; then has_opt2=1; fi
    short="$(cut -c1-90 <<<"$cmd")"

    case "$verdict" in
      allow)
        if [[ $has_opt2 -eq 1 ]]; then key=2; else key=1; fi
        tmux_submit "$pane_id" "$key"
        registrar "[autopilot] $(date '+%H:%M:%S') ALLOW  $role → $short"
        sleep 3 ;;
      deny)
        # Opção 3 = No (ou Esc). Envia 3; se não houver, Esc.
        if grep -qE "3\. *No|3\. *Não" <<<"$dump"; then
          tmux_submit "$pane_id" "3"
        else
          tmux send-keys -t "$pane_id" Escape
        fi
        registrar "[autopilot] $(date '+%H:%M:%S') DENY   $role → $short"
        sleep 3 ;;
      review)
        # Não age — registra UMA vez (até o pedido mudar) p/ decisão manual.
        sf="$REVIEW_STATE_DIR/$role"
        prev="$(cat "$sf" 2>/dev/null)"
        if [[ "$prev" != "$short" ]]; then
          printf '%s' "$short" > "$sf"
          registrar "[autopilot] $(date '+%H:%M:%S') REVIEW $role → $short  (aguarda decisão manual)"
        fi
        sleep 1 ;;
    esac
  done < "$PANES_FILE"
  loops=$((loops + 1))
  if [[ "$MAX_LOOPS" != "0" && "$loops" -ge "$MAX_LOOPS" ]]; then
    registrar "[autopilot] parou após $loops voltas (AUTOPILOT_MAX)"; break
  fi
  sleep "$INTERVAL"
done

registrar "[autopilot] encerrado (janela $SESSION:agents não existe mais)"
