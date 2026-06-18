import io
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from server.app import app

client = TestClient(app)


def _fake_audio_bytes() -> bytes:
    return b"RIFF....WAVEfmt " + b"\x00" * 100


def test_post_transcribe_returns_202_with_job_id():
    with patch("server.app.fila") as mock_fila:
        mock_fila.submeter.return_value = "abc-123"
        response = client.post(
            "/api/transcribe",
            files={"file": ("audio.wav", io.BytesIO(_fake_audio_bytes()), "audio/wav")},
        )
    assert response.status_code == 202
    assert "job_id" in response.json()


def test_post_transcribe_liga_diarizacao_por_canal():
    with patch("server.app.fila") as mock_fila:
        mock_fila.submeter.return_value = "job-1"
        client.post(
            "/api/transcribe",
            files={"file": ("audio.wav", io.BytesIO(_fake_audio_bytes()), "audio/wav")},
        )
    _caminho, opcoes = mock_fila.submeter.call_args.args
    assert opcoes["diarizar_por_canal"] is True


def test_post_transcribe_sem_arquivo_retorna_422():
    response = client.post("/api/transcribe")
    assert response.status_code == 422


def test_post_transcribe_aceita_parametros_opcionais():
    with patch("server.app.fila") as mock_fila:
        mock_fila.submeter.return_value = "xyz-999"
        response = client.post(
            "/api/transcribe",
            files={"file": ("audio.mp3", io.BytesIO(_fake_audio_bytes()), "audio/mpeg")},
            data={"language": "en", "min_speakers": "1", "max_speakers": "3"},
        )
    assert response.status_code == 202
    assert response.json()["job_id"] == "xyz-999"
