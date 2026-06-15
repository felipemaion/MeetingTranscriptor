#!/usr/bin/env bash
# Instala o backend do MeetingTranscriptor como LaunchAgent (launchd):
# - roda em http://127.0.0.1:8765
# - inicia automaticamente no login (RunAtLoad)
# - reinicia sozinho se cair (KeepAlive)
# Idempotente: rodar de novo só atualiza o plist e reinicia o serviço.
#
# Obs.: o Chrome NÃO pode instalar isto sozinho ao adicionar a extensão
# (extensões são sandboxed). Rode este script uma vez você mesmo.
set -euo pipefail

LABEL="com.meetingtranscriptor.backend"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
DOMAIN="gui/$(id -u)"

# Raiz do repo = um nível acima de scripts/
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PYTHON="$REPO_DIR/.venv/bin/python"
LOG_DIR="$HOME/Library/Logs/MeetingTranscriptor"

if [[ ! -x "$PYTHON" ]]; then
  echo "ERRO: venv não encontrado em $PYTHON" >&2
  echo "      Rode ./scripts/install.sh primeiro para criar o .venv." >&2
  exit 1
fi

mkdir -p "$HOME/Library/LaunchAgents" "$LOG_DIR"

# PATH para o serviço achar ffmpeg (transcrição) e o claude CLI (ata).
SERVICE_PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"

cat > "$PLIST" <<PLISTEOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array>
    <string>$PYTHON</string>
    <string>-m</string>
    <string>uvicorn</string>
    <string>server.app:app</string>
    <string>--host</string>
    <string>127.0.0.1</string>
    <string>--port</string>
    <string>8765</string>
  </array>
  <key>WorkingDirectory</key><string>$REPO_DIR</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key><string>$SERVICE_PATH</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>$LOG_DIR/backend.out.log</string>
  <key>StandardErrorPath</key><string>$LOG_DIR/backend.err.log</string>
</dict>
</plist>
PLISTEOF

echo "Plist escrito em $PLIST"

# Remove instância anterior do serviço (idempotente).
launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true

# Libera a porta 8765 se houver um uvicorn iniciado manualmente.
if lsof -ti tcp:8765 >/dev/null 2>&1; then
  echo "Encerrando processo que ocupa a porta 8765…"
  lsof -ti tcp:8765 | xargs kill 2>/dev/null || true
  sleep 1
fi

launchctl bootstrap "$DOMAIN" "$PLIST"
launchctl kickstart -k "$DOMAIN/$LABEL" 2>/dev/null || true

echo "Aguardando o backend subir…"
for _ in $(seq 1 15); do
  if curl -s --max-time 2 http://127.0.0.1:8765/health >/dev/null 2>&1; then
    echo "✅ Backend no ar em http://127.0.0.1:8765 (launchd: $LABEL)"
    echo "   Logs: $LOG_DIR/backend.{out,err}.log"
    exit 0
  fi
  sleep 1
done

echo "⚠️  Backend não respondeu. Veja $LOG_DIR/backend.err.log" >&2
exit 1
