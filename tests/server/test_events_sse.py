"""Testa o endpoint SSE /api/jobs/{id}/events."""
import json
import threading
import time
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from server.app import app
from server.jobs import Job

client = TestClient(app)


def _make_job_with_hook_capture():
    """Cria job fake que captura o hook registrado e permite dispará-lo."""
    registered_hooks = []

    job = MagicMock(spec=Job)
    job.status = "running"
    job.stage = "transcribe"
    job.progress = 0.4
    job.error = None

    def add_hook(cb):
        registered_hooks.append(cb)

    def remove_hook(cb):
        try:
            registered_hooks.remove(cb)
        except ValueError:
            pass

    job.add_hook.side_effect = add_hook
    job.remove_hook.side_effect = remove_hook

    return job, registered_hooks


def test_events_job_nao_encontrado_retorna_404():
    with patch("server.app.fila") as mock_fila:
        mock_fila.get.return_value = None
        response = client.get("/api/jobs/nao-existe/events")
    assert response.status_code == 404


def test_events_retorna_content_type_sse():
    job, hooks = _make_job_with_hook_capture()
    job.status = "done"

    with patch("server.app.fila") as mock_fila:
        mock_fila.get.return_value = job
        response = client.get("/api/jobs/xyz/events")

    assert "text/event-stream" in response.headers["content-type"]


def test_events_job_done_envia_evento_final():
    job, hooks = _make_job_with_hook_capture()
    job.status = "done"
    job.stage = "done"
    job.progress = 1.0

    with patch("server.app.fila") as mock_fila:
        mock_fila.get.return_value = job
        response = client.get("/api/jobs/xyz/events")

    # Deve conter pelo menos um evento SSE com stage done
    body = response.text
    assert "data:" in body
    # Extrai o payload do último evento
    data_lines = [ln[5:] for ln in body.splitlines() if ln.startswith("data:")]
    last = json.loads(data_lines[-1])
    assert last["stage"] == "done"
