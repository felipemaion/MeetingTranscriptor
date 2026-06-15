#!/usr/bin/env bash
# Remove o LaunchAgent do backend do MeetingTranscriptor (desfaz o
# install_backend_service.sh). Rode se você remover a extensão e não quiser
# mais o backend subindo no login.
set -euo pipefail

LABEL="com.meetingtranscriptor.backend"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
DOMAIN="gui/$(id -u)"

launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
rm -f "$PLIST"

echo "✅ LaunchAgent removido ($LABEL)."
echo "   O backend não iniciará mais automaticamente no login."
