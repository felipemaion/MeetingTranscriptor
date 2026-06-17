"""Testes para a normalização de áudio (server/audio.py)."""

import types
from pathlib import Path
from unittest.mock import patch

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
