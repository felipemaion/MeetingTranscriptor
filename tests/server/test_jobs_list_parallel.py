"""Lista de jobs (GET /api/jobs) e execução em paralelo (max_workers)."""

import threading
import time
from pathlib import Path
from types import SimpleNamespace

from server.jobs import FilaJobs


def _fila_com_bloqueio(max_workers: int):
    """FilaJobs cujo transcrever registra que começou e bloqueia até liberar."""
    release = threading.Event()
    running: list[int] = []
    lock = threading.Lock()

    class FakeTranscritor:
        def transcrever(self, caminho, progress_hook=None):
            with lock:
                running.append(1)
            release.wait(timeout=3)
            return SimpleNamespace(segmentos=[], duracao_audio=0, idioma_detectado="pt", falantes_detectados=[])

    fila = FilaJobs(lambda _opcoes: FakeTranscritor(), max_workers=max_workers)
    return fila, running, release


def _aguarda(cond, timeout=3.0):
    fim = time.time() + timeout
    while time.time() < fim and not cond():
        time.sleep(0.01)


def test_dois_jobs_rodam_em_paralelo_com_max_workers_2():
    fila, running, release = _fila_com_bloqueio(max_workers=2)
    fila.submeter(Path("a.wav"), {})
    fila.submeter(Path("b.wav"), {})
    _aguarda(lambda: len(running) >= 2)
    assert len(running) == 2  # ambos em execução ao mesmo tempo
    release.set()


def test_um_worker_serializa():
    fila, running, release = _fila_com_bloqueio(max_workers=1)
    fila.submeter(Path("a.wav"), {})
    fila.submeter(Path("b.wav"), {})
    _aguarda(lambda: len(running) >= 1)
    time.sleep(0.2)  # dá tempo de um 2º começar se fosse paralelo
    assert len(running) == 1  # só um roda; o outro fica enfileirado
    release.set()


def test_endpoint_get_api_jobs():
    from fastapi.testclient import TestClient
    from server.app import app

    resp = TestClient(app).get("/api/jobs")
    assert resp.status_code == 200
    assert "jobs" in resp.json()
    assert isinstance(resp.json()["jobs"], list)


def test_listar_traz_os_jobs_submetidos():
    fila, running, release = _fila_com_bloqueio(max_workers=2)
    jid = fila.submeter(Path("a.wav"), {})
    _aguarda(lambda: len(running) >= 1)
    jobs = fila.listar()
    assert any(j["id"] == jid for j in jobs)
    item = next(j for j in jobs if j["id"] == jid)
    assert item["status"] in ("queued", "running")
    assert "stage" in item and "progress" in item
    release.set()
