"""Config de paralelismo em runtime (GET/POST /api/config) e set_max_workers."""

import threading
import time
from pathlib import Path
from types import SimpleNamespace

from fastapi.testclient import TestClient

from server.jobs import FilaJobs


def test_set_max_workers_libera_jobs_enfileirados():
    release = threading.Event()
    running: list[int] = []
    lock = threading.Lock()

    class FakeT:
        def transcrever(self, caminho, progress_hook=None):
            with lock:
                running.append(1)
            release.wait(timeout=3)
            return SimpleNamespace(segmentos=[], duracao_audio=0, idioma_detectado="pt", falantes_detectados=[])

    fila = FilaJobs(lambda _o: FakeT(), max_workers=1)
    fila.submeter(Path("a.wav"), {})
    fila.submeter(Path("b.wav"), {})
    time.sleep(0.2)
    assert len(running) == 1  # serial

    fila.set_max_workers(2)  # sobe o limite em runtime
    fim = time.time() + 3
    while len(running) < 2 and time.time() < fim:
        time.sleep(0.01)
    assert len(running) == 2  # o 2º job destravou
    release.set()


def test_get_e_post_config(tmp_path, monkeypatch):
    monkeypatch.setenv("MTT_CONFIG", str(tmp_path / "config.json"))
    from server.app import app

    client = TestClient(app)
    assert client.get("/api/config").status_code == 200

    resp = client.post("/api/config", json={"max_jobs": 3})
    assert resp.status_code == 200
    assert resp.json()["max_jobs"] == 3
    assert client.get("/api/config").json()["max_jobs"] == 3
    # persistiu no arquivo
    assert "max_jobs" in (tmp_path / "config.json").read_text()


def test_post_config_rejeita_menor_que_um(tmp_path, monkeypatch):
    monkeypatch.setenv("MTT_CONFIG", str(tmp_path / "config.json"))
    from server.app import app

    resp = TestClient(app).post("/api/config", json={"max_jobs": 0})
    assert resp.status_code == 422
