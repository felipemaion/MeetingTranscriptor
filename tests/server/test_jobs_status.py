from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from server.app import app
from server.jobs import Job

client = TestClient(app)


def _mock_job(status="queued", stage="load", progress=0.0, error=None):
    job = MagicMock(spec=Job)
    job.status = status
    job.stage = stage
    job.progress = progress
    job.error = error
    return job


def test_get_job_existente_retorna_status():
    with patch("server.app.fila") as mock_fila:
        mock_fila.get.return_value = _mock_job(status="running", stage="transcribe", progress=0.4)
        response = client.get("/api/jobs/abc-123")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "running"
    assert body["stage"] == "transcribe"
    assert body["progress"] == 0.4
    assert body["error"] is None


def test_get_job_nao_encontrado_retorna_404():
    with patch("server.app.fila") as mock_fila:
        mock_fila.get.return_value = None
        response = client.get("/api/jobs/nao-existe")
    assert response.status_code == 404
    # FastAPI HTTPException encapsula o payload em "detail"
    assert "error" in response.json()["detail"]


def test_get_job_done_com_erro():
    with patch("server.app.fila") as mock_fila:
        mock_fila.get.return_value = _mock_job(status="error", stage="load", progress=0.05, error="falhou")
        response = client.get("/api/jobs/err-1")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "error"
    assert body["error"] == "falhou"
