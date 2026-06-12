import json
import queue
import tempfile
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse

from server.jobs import FilaJobs
from transcrever.transcriber import OpcoesTranscricao, Transcritor

app = FastAPI(title="MeetingTranscriptor API")

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"(chrome-extension://.*|http://localhost(:\d+)?)",
    allow_methods=["*"],
    allow_headers=["*"],
)


def _criar_transcritor(opcoes_dict: dict) -> Transcritor:
    opcoes = OpcoesTranscricao(**opcoes_dict)
    return Transcritor(opcoes)


fila = FilaJobs(_criar_transcritor)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/api/transcribe", status_code=202)
async def transcribe(
    file: UploadFile = File(...),
    language: Optional[str] = Form(None),
    min_speakers: Optional[int] = Form(None),
    max_speakers: Optional[int] = Form(None),
):
    conteudo = await file.read()
    sufixo = Path(file.filename or "audio.wav").suffix or ".wav"
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=sufixo)
    tmp.write(conteudo)
    tmp.flush()

    opcoes_dict = {}
    if language:
        opcoes_dict["idioma"] = language
    if min_speakers is not None:
        opcoes_dict["falantes_min"] = min_speakers
    if max_speakers is not None:
        opcoes_dict["falantes_max"] = max_speakers

    job_id = fila.submeter(Path(tmp.name), opcoes_dict)
    return JSONResponse(status_code=202, content={"job_id": job_id})


@app.get("/api/jobs/{job_id}/events")
def get_job_events(job_id: str):
    job = fila.get(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail={"error": f"Job {job_id!r} não encontrado"})

    def _stream():
        if job.status in ("done", "error"):
            payload = {"stage": job.stage, "message": job.error or "Concluído", "progress": job.progress}
            yield f"data: {json.dumps(payload)}\n\n"
            return

        q: queue.Queue = queue.Queue()

        def hook(event: dict) -> None:
            q.put(event)

        job.add_hook(hook)
        try:
            while True:
                try:
                    event = q.get(timeout=30)
                except queue.Empty:
                    break
                yield f"data: {json.dumps(event)}\n\n"
                if event.get("stage") == "done":
                    break
        finally:
            job.remove_hook(hook)

    return StreamingResponse(_stream(), media_type="text/event-stream")


@app.get("/api/jobs/{job_id}")
def get_job(job_id: str):
    job = fila.get(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail={"error": f"Job {job_id!r} não encontrado"})
    return {
        "status": job.status,
        "stage": job.stage,
        "progress": job.progress,
        "error": job.error,
    }


@app.get("/api/jobs/{job_id}/result")
def get_job_result(job_id: str):
    job = fila.get(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail={"error": f"Job {job_id!r} não encontrado"})
    if job.status != "done" or job.resultado is None:
        raise HTTPException(status_code=409, detail={"error": "Job ainda não concluído"})

    res = job.resultado
    segmentos = [
        {
            "id": i,
            "start": seg["start"],
            "end": seg["end"],
            "text": seg["text"],
            "speaker": seg.get("speaker"),
            **({"words": seg["words"]} if seg.get("words") else {}),
        }
        for i, seg in enumerate(res.segmentos)
    ]
    return {
        "duration": res.duracao_audio,
        "language": res.idioma_detectado,
        "speakers": res.falantes_detectados,
        "segments": segmentos,
    }
