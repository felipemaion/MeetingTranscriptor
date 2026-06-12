from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from server.app import app
from server.jobs import Job
from transcrever.transcriber import ResultadoTranscricao

client = TestClient(app)

_SEGMENTOS = [
    {
        "start": 0.0,
        "end": 2.5,
        "text": "boa tarde",
        "speaker": "SPEAKER_00",
        "words": [
            {"start": 0.0, "end": 1.0, "word": "boa", "speaker": "SPEAKER_00", "score": 0.9},
            {"start": 1.1, "end": 2.5, "word": "tarde", "speaker": "SPEAKER_00", "score": 0.85},
        ],
    }
]


def _done_job():
    job = MagicMock(spec=Job)
    job.status = "done"
    job.resultado = ResultadoTranscricao(
        texto="boa tarde",
        segmentos=_SEGMENTOS,
        idioma_detectado="pt",
        duracao_audio=2.5,
        diarizado=True,
        falantes_detectados=["SPEAKER_00"],
    )
    return job


def test_result_retorna_segmentos_no_shape_do_contrato():
    with patch("server.app.fila") as mock_fila:
        mock_fila.get.return_value = _done_job()
        response = client.get("/api/jobs/abc/result")
    assert response.status_code == 200
    body = response.json()
    assert body["language"] == "pt"
    assert body["duration"] == 2.5
    assert body["speakers"] == ["SPEAKER_00"]
    segs = body["segments"]
    assert len(segs) == 1
    seg = segs[0]
    assert seg["id"] == 0
    assert seg["start"] == 0.0
    assert seg["end"] == 2.5
    assert seg["text"] == "boa tarde"
    assert seg["speaker"] == "SPEAKER_00"
    assert len(seg["words"]) == 2


def test_result_job_nao_encontrado_retorna_404():
    with patch("server.app.fila") as mock_fila:
        mock_fila.get.return_value = None
        response = client.get("/api/jobs/nao-existe/result")
    assert response.status_code == 404


def test_result_job_ainda_em_execucao_retorna_409():
    job = MagicMock(spec=Job)
    job.status = "running"
    job.resultado = None
    with patch("server.app.fila") as mock_fila:
        mock_fila.get.return_value = job
        response = client.get("/api/jobs/em-andamento/result")
    assert response.status_code == 409
    assert "error" in response.json()["detail"]
