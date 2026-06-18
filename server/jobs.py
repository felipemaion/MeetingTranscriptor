"""Fila de jobs em memória — um job roda por vez (KISS)."""
from __future__ import annotations

import threading
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, Optional


@dataclass
class Job:
    id: str
    caminho_audio: Path
    opcoes: dict
    status: str = "queued"   # queued | running | done | error
    stage: str = "load"      # load | transcribe | align | diarize | done
    progress: float = 0.0
    error: Optional[str] = None
    resultado: Optional[Any] = None
    # Callbacks registrados para SSE
    _hooks: list[Callable] = field(default_factory=list, repr=False)

    def add_hook(self, cb: Callable) -> None:
        self._hooks.append(cb)

    def remove_hook(self, cb: Callable) -> None:
        self._hooks.discard(cb) if hasattr(self._hooks, "discard") else None
        try:
            self._hooks.remove(cb)
        except ValueError:
            pass

    def emit(self, stage: str, message: str, progress: float) -> None:
        self.stage = stage
        self.progress = progress
        for cb in list(self._hooks):
            try:
                cb({"stage": stage, "message": message, "progress": progress})
            except Exception:
                pass


_STAGE_PROGRESS = {
    "load": 0.05,
    "transcribe": 0.40,
    "align": 0.70,
    "diarize": 0.90,
    "done": 1.0,
}


class FilaJobs:
    """Fila com execução em thread; `max_workers` jobs em paralelo (default 1).

    WhisperX é pesado (CPU + RAM): paralelismo alto satura a máquina e pode
    estourar memória. `max_workers` vem de MAX_JOBS (ver server/app.py).
    """

    def __init__(self, criar_transcritor, max_workers: int = 1):
        self._criar_transcritor = criar_transcritor
        self._jobs: dict[str, Job] = {}
        self._lock = threading.Lock()
        # Gate de concorrência redimensionável em runtime (Semaphore não permite
        # mudar o limite depois de criado).
        self._cv = threading.Condition()
        self._running = 0
        self.max_workers = max(1, max_workers)

    def set_max_workers(self, n: int) -> int:
        with self._cv:
            self.max_workers = max(1, int(n))
            self._cv.notify_all()  # acorda jobs enfileirados se o limite subiu
            return self.max_workers

    def _acquire(self) -> None:
        with self._cv:
            while self._running >= self.max_workers:
                self._cv.wait()
            self._running += 1

    def _release(self) -> None:
        with self._cv:
            self._running -= 1
            self._cv.notify()

    def listar(self) -> list[dict]:
        with self._lock:
            return [
                {"id": j.id, "status": j.status, "stage": j.stage, "progress": j.progress, "error": j.error}
                for j in self._jobs.values()
            ]

    def submeter(self, caminho_audio: Path, opcoes: dict) -> str:
        job_id = str(uuid.uuid4())
        job = Job(id=job_id, caminho_audio=caminho_audio, opcoes=opcoes)
        with self._lock:
            self._jobs[job_id] = job
        thread = threading.Thread(target=self._executar, args=(job,), daemon=True)
        thread.start()
        return job_id

    def get(self, job_id: str) -> Optional[Job]:
        return self._jobs.get(job_id)

    def _executar(self, job: Job) -> None:
        self._acquire()
        try:
            job.status = "running"
            try:
                transcritor = self._criar_transcritor(job.opcoes)

                def hook(stage: str, msg: str) -> None:
                    progress = _STAGE_PROGRESS.get(stage, job.progress)
                    job.emit(stage, msg, progress)

                resultado = transcritor.transcrever(job.caminho_audio, progress_hook=hook)
                job.resultado = resultado
                job.status = "done"
                job.emit("done", "Concluído", 1.0)
            except Exception as exc:
                job.status = "error"
                job.error = str(exc)
                job.emit("done", f"Erro: {exc}", job.progress)
        finally:
            self._release()
