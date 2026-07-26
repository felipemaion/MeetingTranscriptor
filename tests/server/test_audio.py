"""Testes para a normalização de áudio (server/audio.py)."""

import shutil
import types
import wave
from pathlib import Path
from unittest.mock import patch

import numpy as np
import pytest

from server.audio import normalizar_audio


def _origem(tmp_path: Path) -> Path:
    src = tmp_path / "in.webm"
    src.write_bytes(b"audio-bruto")
    return src


def test_desligado_por_env_devolve_original(tmp_path, monkeypatch):
    monkeypatch.setenv("NORMALIZE_AUDIO", "0")
    src = _origem(tmp_path)
    assert normalizar_audio(src) == src


def test_sem_ffmpeg_devolve_original(tmp_path, monkeypatch):
    monkeypatch.delenv("NORMALIZE_AUDIO", raising=False)
    src = _origem(tmp_path)
    with patch("server.audio.shutil.which", return_value=None):
        assert normalizar_audio(src) == src


def test_ffmpeg_ok_devolve_arquivo_normalizado(tmp_path, monkeypatch):
    monkeypatch.delenv("NORMALIZE_AUDIO", raising=False)
    src = _origem(tmp_path)

    def fake_run(cmd, **kwargs):
        Path(cmd[-1]).write_bytes(b"wav-normalizado")  # ffmpeg "gera" a saída
        return types.SimpleNamespace(returncode=0, stdout=b"", stderr=b"")

    with patch("server.audio.shutil.which", return_value="/usr/bin/ffmpeg"), \
         patch("server.audio.subprocess.run", side_effect=fake_run):
        out = normalizar_audio(src)

    assert out != src
    assert out.suffix == ".wav"
    assert out.read_bytes() == b"wav-normalizado"


def test_ffmpeg_falha_devolve_original(tmp_path, monkeypatch):
    monkeypatch.delenv("NORMALIZE_AUDIO", raising=False)
    src = _origem(tmp_path)

    def fake_run(cmd, **kwargs):
        return types.SimpleNamespace(returncode=1, stdout=b"", stderr=b"erro")

    with patch("server.audio.shutil.which", return_value="/usr/bin/ffmpeg"), \
         patch("server.audio.subprocess.run", side_effect=fake_run):
        assert normalizar_audio(src) == src


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="ffmpeg ausente")
def test_preserva_estereo_para_diarizacao_por_canal(tmp_path, monkeypatch):
    """O estéreo (aba=L, mic=R) precisa sobreviver à normalização — é o que
    permite a diarização por canal. Sem `-ac 1`, ffmpeg mantém os 2 canais."""
    monkeypatch.delenv("NORMALIZE_AUDIO", raising=False)
    src = tmp_path / "estereo.wav"
    sr = 16000
    esquerdo = (np.ones(sr) * 0.3).astype("<f4")
    direito = (np.zeros(sr)).astype("<f4")
    inter = (np.stack([esquerdo, direito], axis=1).reshape(-1) * 32767).astype("<i2")
    with wave.open(str(src), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(inter.tobytes())

    out = normalizar_audio(src)

    with wave.open(str(out), "rb") as w:
        assert w.getnchannels() == 2
