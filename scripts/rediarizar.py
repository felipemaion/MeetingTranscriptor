"""Re-roda só a diarização sobre uma transcrição já existente (saidas/<nome>.json).

Reaproveita os segmentos já transcritos+alinhados e aplica a diarização +
assign_word_speakers do whisperx, regenerando txt/srt/json. Evita reprocessar
a etapa cara de Whisper quando só a diarização precisa ser refeita.

Uso: python scripts/rediarizar.py saidas/Magna.json
"""
from __future__ import annotations

import json
import sys
import time
import warnings
from pathlib import Path

warnings.filterwarnings("ignore")

from huggingface_hub import HfFolder

import whisperx
from whisperx.diarize import DiarizationPipeline

from transcrever import formatters


def main() -> int:
    json_path = Path(sys.argv[1] if len(sys.argv) > 1 else "saidas/Magna.json")
    data = json.loads(json_path.read_text(encoding="utf-8"))
    audio_path = data["arquivo"]
    segmentos = data["segmentos"]
    print(f"Carregado: {json_path}  ({len(segmentos)} segmentos)")
    print(f"Áudio: {audio_path}")

    token = HfFolder.get_token()
    if not token:
        print("ERRO: sem token HF (huggingface-cli login).")
        return 1

    print("Carregando áudio...")
    audio = whisperx.load_audio(audio_path)

    print("Diarizando (pyannote 3.1) — pode levar alguns minutos...")
    t0 = time.time()
    diar = DiarizationPipeline(
        model_name="pyannote/speaker-diarization-3.1",
        token=token,
        device="cpu",
    )
    diar_df = diar(audio)
    print(f"  diarização levou {time.time() - t0:.0f}s, {len(diar_df)} turnos")

    # assign_word_speakers espera o resultado alinhado no formato {"segments": [...]}
    result = whisperx.assign_word_speakers(diar_df, {"segments": segmentos})
    segs = result["segments"]

    falantes = sorted({s.get("speaker") for s in segs if s.get("speaker")})
    print(f"Falantes detectados: {falantes}  ({len(falantes)})")

    # Atualiza o payload e regenera saídas
    data["segmentos"] = segs
    data["diarizado"] = bool(falantes)
    data["falantes_detectados"] = falantes

    base = json_path.with_suffix("")
    formatters.salvar_json(data, base.with_suffix(".json"))
    formatters.salvar_txt(segs, base.with_suffix(".txt"), diarizado=bool(falantes))
    formatters.salvar_srt(segs, base.with_suffix(".srt"), diarizado=bool(falantes))
    print(f"Regenerado: {base}.json/.txt/.srt")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
