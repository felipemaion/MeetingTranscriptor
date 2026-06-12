"""Formatadores de saída: TXT, SRT, VTT e JSON."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Sequence


def _formatar_timestamp_srt(segundos: float) -> str:
    """HH:MM:SS,mmm (formato SRT)"""
    if segundos < 0:
        segundos = 0
    horas = int(segundos // 3600)
    minutos = int((segundos % 3600) // 60)
    seg = int(segundos % 60)
    millis = int(round((segundos - int(segundos)) * 1000))
    if millis == 1000:
        millis = 0
        seg += 1
    return f"{horas:02d}:{minutos:02d}:{seg:02d},{millis:03d}"


def _formatar_timestamp_vtt(segundos: float) -> str:
    return _formatar_timestamp_srt(segundos).replace(",", ".")


def _formatar_timestamp_curto(segundos: float) -> str:
    """HH:MM:SS — usado no TXT de reunião."""
    if segundos < 0:
        segundos = 0
    horas = int(segundos // 3600)
    minutos = int((segundos % 3600) // 60)
    seg = int(segundos % 60)
    if horas:
        return f"{horas:02d}:{minutos:02d}:{seg:02d}"
    return f"{minutos:02d}:{seg:02d}"


def _label_falante(speaker: str | None, mapeamento: dict | None) -> str:
    if not speaker:
        return "FALANTE_?"
    if mapeamento and speaker in mapeamento:
        return mapeamento[speaker]
    # SPEAKER_00 → FALANTE 1, SPEAKER_01 → FALANTE 2, ...
    if speaker.startswith("SPEAKER_"):
        try:
            return f"FALANTE {int(speaker.split('_', 1)[1]) + 1}"
        except ValueError:
            pass
    return speaker


def salvar_txt(
    segmentos: Sequence[dict],
    caminho: Path,
    diarizado: bool = False,
    mapeamento: dict | None = None,
) -> None:
    """Texto puro. Se diarizado, agrupa falas consecutivas do mesmo falante."""
    if not diarizado or not any(s.get("speaker") for s in segmentos):
        # Sem diarização → só junta o texto
        caminho.write_text(
            "\n".join(s["text"].strip() for s in segmentos if s.get("text", "").strip()),
            encoding="utf-8",
        )
        return

    blocos = []
    falante_atual = None
    inicio_bloco = None
    fala_atual: list[str] = []

    def _flush():
        if fala_atual:
            ts = _formatar_timestamp_curto(inicio_bloco or 0)
            label = _label_falante(falante_atual, mapeamento)
            blocos.append(f"[{ts}] {label}: {' '.join(fala_atual).strip()}")

    for seg in segmentos:
        texto = seg.get("text", "").strip()
        if not texto:
            continue
        speaker = seg.get("speaker")
        if speaker != falante_atual:
            _flush()
            falante_atual = speaker
            inicio_bloco = seg.get("start", 0.0)
            fala_atual = [texto]
        else:
            fala_atual.append(texto)
    _flush()

    caminho.write_text("\n\n".join(blocos), encoding="utf-8")


def salvar_srt(
    segmentos: Sequence[dict],
    caminho: Path,
    diarizado: bool = False,
    mapeamento: dict | None = None,
) -> None:
    """Legenda SRT. Se diarizado, prefixa o falante na linha."""
    linhas = []
    for i, seg in enumerate(segmentos, start=1):
        texto = seg.get("text", "").strip()
        if not texto:
            continue
        if diarizado and seg.get("speaker"):
            label = _label_falante(seg["speaker"], mapeamento)
            texto = f"{label}: {texto}"
        inicio = _formatar_timestamp_srt(seg["start"])
        fim = _formatar_timestamp_srt(seg["end"])
        linhas.append(f"{i}\n{inicio} --> {fim}\n{texto}\n")
    caminho.write_text("\n".join(linhas), encoding="utf-8")


def salvar_vtt(
    segmentos: Sequence[dict],
    caminho: Path,
    diarizado: bool = False,
    mapeamento: dict | None = None,
) -> None:
    """Legenda WebVTT."""
    linhas = ["WEBVTT", ""]
    for seg in segmentos:
        texto = seg.get("text", "").strip()
        if not texto:
            continue
        if diarizado and seg.get("speaker"):
            label = _label_falante(seg["speaker"], mapeamento)
            texto = f"<v {label}>{texto}"
        inicio = _formatar_timestamp_vtt(seg["start"])
        fim = _formatar_timestamp_vtt(seg["end"])
        linhas.append(f"{inicio} --> {fim}")
        linhas.append(texto)
        linhas.append("")
    caminho.write_text("\n".join(linhas), encoding="utf-8")


def salvar_json(payload: dict, caminho: Path) -> None:
    caminho.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


FORMATOS_DISPONIVEIS = {"txt", "srt", "vtt", "json"}


def parse_mapeamento(arg: str | None) -> dict[str, str]:
    """Aceita 'SPEAKER_00=Felipe,SPEAKER_01=Ana' ou caminho para JSON."""
    if not arg:
        return {}
    # tenta como arquivo JSON
    p = Path(arg)
    if p.exists() and p.is_file():
        try:
            return json.loads(p.read_text(encoding="utf-8"))
        except Exception:
            pass
    # tenta como string CSV
    mapa: dict[str, str] = {}
    for parte in arg.split(","):
        if "=" in parte:
            k, v = parte.split("=", 1)
            mapa[k.strip()] = v.strip()
    return mapa
