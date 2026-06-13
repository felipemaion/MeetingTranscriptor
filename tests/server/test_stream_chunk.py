"""Testa POST /api/stream/chunk — transcrição rápida SEM diarização."""
import io
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from server.app import app
from transcrever.transcriber import ResultadoTranscricao

client = TestClient(app)

_FAKE_AUDIO = b"RIFF....WAVEfmt " + b"\x00" * 100

_RESULTADO_FAKE = ResultadoTranscricao(
    texto="bom dia pessoal",
    segmentos=[
        {"start": 0.0, "end": 2.1, "text": "bom dia pessoal", "speaker": None},
    ],
    idioma_detectado="pt",
    duracao_audio=2.1,
    diarizado=False,
    falantes_detectados=[],
)


def _post_chunk(stream_id="s1", seq=0, audio=_FAKE_AUDIO):
    return client.post(
        "/api/stream/chunk",
        files={"file": ("chunk.webm", io.BytesIO(audio), "audio/webm")},
        data={"stream_id": stream_id, "seq": str(seq)},
    )


def test_chunk_retorna_200_com_shape_correto():
    with patch("server.app.transcrever_chunk") as mock_tc:
        mock_tc.return_value = _RESULTADO_FAKE
        response = _post_chunk()
    assert response.status_code == 200
    body = response.json()
    assert body["stream_id"] == "s1"
    assert body["seq"] == 0
    assert body["text"] == "bom dia pessoal"
    segs = body["segments"]
    assert len(segs) == 1
    assert segs[0]["start"] == 0.0
    assert segs[0]["end"] == 2.1
    assert segs[0]["text"] == "bom dia pessoal"
    assert "speaker" not in segs[0]


def test_chunk_sem_arquivo_retorna_422():
    response = client.post(
        "/api/stream/chunk",
        data={"stream_id": "s1", "seq": "0"},
    )
    assert response.status_code == 422


def test_chunk_sem_stream_id_retorna_422():
    response = client.post(
        "/api/stream/chunk",
        files={"file": ("chunk.webm", io.BytesIO(_FAKE_AUDIO), "audio/webm")},
        data={"seq": "0"},
    )
    assert response.status_code == 422


def test_chunk_seq_diferentes_independentes():
    resultados = [
        ResultadoTranscricao(
            texto=f"trecho {i}",
            segmentos=[{"start": 0.0, "end": 1.0, "text": f"trecho {i}", "speaker": None}],
            idioma_detectado="pt",
            duracao_audio=1.0,
            diarizado=False,
            falantes_detectados=[],
        )
        for i in range(2)
    ]
    with patch("server.app.transcrever_chunk") as mock_tc:
        mock_tc.side_effect = resultados
        r0 = _post_chunk(seq=0)
        r1 = _post_chunk(seq=1)
    assert r0.json()["seq"] == 0
    assert r1.json()["seq"] == 1
    assert r0.json()["text"] == "trecho 0"
    assert r1.json()["text"] == "trecho 1"


def test_chunk_erro_na_transcricao_retorna_500():
    with patch("server.app.transcrever_chunk") as mock_tc:
        mock_tc.side_effect = RuntimeError("modelo falhou")
        response = _post_chunk()
    assert response.status_code == 500
    assert "error" in response.json()["detail"]
