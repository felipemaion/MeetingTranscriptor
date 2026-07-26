"""Pré-processamento de áudio antes de transcrever/diarizar."""

import os
import shutil
import subprocess
import tempfile
from pathlib import Path


def normalizar_audio(origem: Path) -> Path:
    """Normaliza o volume (EBU R128 loudnorm) e converte para wav 16 kHz.

    Áudio muito baixo (ex.: captura de chamada com volume fraco) prejudica tanto
    a transcrição quanto a diarização; o loudnorm traz a faixa para um nível
    padrão. **Preserva a contagem de canais do original** (sem `-ac`): o estéreo
    das gravações da extensão (aba=L, mic=R) é o que permite a diarização por
    canal. Em QUALQUER falha (ffmpeg ausente, erro, saída vazia) devolve o
    arquivo original — nunca quebra o job. Desligável com NORMALIZE_AUDIO=0.
    """
    if os.environ.get("NORMALIZE_AUDIO", "1") == "0":
        return origem
    if shutil.which("ffmpeg") is None:
        return origem

    destino = Path(tempfile.NamedTemporaryFile(delete=False, suffix=".wav").name)
    cmd = [
        "ffmpeg", "-y", "-i", str(origem),
        "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
        "-ar", "16000",
        str(destino),
    ]
    try:
        resultado = subprocess.run(cmd, capture_output=True, timeout=300)
    except Exception:
        return origem

    if resultado.returncode != 0 or not destino.exists() or destino.stat().st_size == 0:
        return origem
    return destino
