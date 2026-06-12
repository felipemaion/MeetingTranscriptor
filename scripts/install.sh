#!/usr/bin/env bash
# Script de instalação para macOS (Apple Silicon e Intel) e Linux.
# Cria o venv, instala dependências e checa o ffmpeg.

set -euo pipefail

cd "$(dirname "$0")/.."
PROJ_DIR="$(pwd)"
echo "📁 Projeto: $PROJ_DIR"

# 1. Verifica Python 3.10+
if ! command -v python3 >/dev/null 2>&1; then
  echo "❌ python3 não encontrado. Instale o Python 3.10+ antes de continuar."
  exit 1
fi
PY_VER=$(python3 -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')
echo "✓ Python $PY_VER detectado"

# 2. Verifica ffmpeg
if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "⚠️  ffmpeg não encontrado."
  if [[ "$OSTYPE" == "darwin"* ]]; then
    echo "   Instale com: brew install ffmpeg"
  else
    echo "   Instale com: sudo apt install ffmpeg  (Debian/Ubuntu)"
  fi
  echo "   Aborte (Ctrl+C) ou continue mesmo assim..."
  read -r -p "   Continuar? [y/N] " resp
  [[ "$resp" =~ ^[Yy]$ ]] || exit 1
else
  echo "✓ ffmpeg encontrado: $(which ffmpeg)"
fi

# 3. Cria venv
if [ ! -d ".venv" ]; then
  echo "🔧 Criando venv em .venv ..."
  python3 -m venv .venv
fi

# 4. Ativa venv e instala
# shellcheck disable=SC1091
source .venv/bin/activate
echo "📦 Atualizando pip..."
python -m pip install --upgrade pip wheel >/dev/null
echo "📦 Instalando dependências..."
python -m pip install -r requirements.txt
echo "📦 Instalando o projeto (registra o comando 'transcrever')..."
python -m pip install -e .

# 5. Copia .env se ainda não existir
if [ ! -f ".env" ]; then
  cp .env.example .env
  echo "✓ Criado .env (copia de .env.example)"
fi

echo
echo "✅ Tudo pronto!"
echo
echo "Para usar:"
echo "   source .venv/bin/activate"
echo "   transcrever exemplos/reuniao.m4a"
echo
echo "💡 Para diarização (quem falou cada trecho):"
echo "   1. huggingface-cli login   (se ainda não fez)"
echo "   2. Aceite os termos dos modelos pyannote (1× na vida):"
echo "      https://huggingface.co/pyannote/speaker-diarization-3.1"
echo "      https://huggingface.co/pyannote/segmentation-3.0"
