import json
import os
import queue
import subprocess
import tempfile
import threading
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, field_validator

from server.audio import normalizar_audio
from server.jobs import FilaJobs
from transcrever.transcriber import OpcoesTranscricao, ResultadoTranscricao, Transcritor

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


# MAX_JOBS = quantas transcrições rodam em paralelo. WhisperX é pesado em
# CPU/RAM, então o default é 1. O valor é configurável em runtime pela tela de
# configurações (POST /api/config) e persistido em arquivo (sobrevive a restart):
# arquivo > env MAX_JOBS > 1.
def _config_path() -> Path:
    return Path(os.environ.get("MTT_CONFIG", str(Path.home() / ".meetingtranscriptor" / "config.json")))


def _load_max_jobs() -> int:
    try:
        return max(1, int(json.loads(_config_path().read_text(encoding="utf-8"))["max_jobs"]))
    except Exception:
        return max(1, int(os.environ.get("MAX_JOBS", "1")))


def _save_max_jobs(n: int) -> None:
    path = _config_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({"max_jobs": int(n)}), encoding="utf-8")


fila = FilaJobs(_criar_transcritor, max_workers=_load_max_jobs())


def transcrever_chunk(caminho_audio: Path) -> ResultadoTranscricao:
    """Transcrição rápida de um trecho: sem alinhamento nem diarização."""
    opcoes = OpcoesTranscricao(diarizar=False)
    return Transcritor(opcoes).transcrever(caminho_audio)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/api/jobs")
def list_jobs():
    """Lista os jobs (para o site mostrar transcrições em andamento)."""
    return {"jobs": fila.listar()}


class ConfigRequest(BaseModel):
    max_jobs: int

    @field_validator("max_jobs")
    @classmethod
    def pelo_menos_um(cls, v: int) -> int:
        if v < 1:
            raise ValueError("max_jobs deve ser >= 1")
        return v


@app.get("/api/config")
def get_config():
    return {"max_jobs": fila.max_workers}


@app.post("/api/config")
def set_config(req: ConfigRequest):
    n = fila.set_max_workers(req.max_jobs)
    _save_max_jobs(n)  # persiste p/ sobreviver a restart
    return {"max_jobs": n}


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

    # Gravações da extensão trazem aba e microfone em canais separados; ligamos
    # a diarização por canal (estéreo → quem falou sem pyannote). Áudio mono cai
    # automaticamente no pyannote.
    opcoes_dict = {"diarizar_por_canal": True}
    if language:
        opcoes_dict["idioma"] = language
    if min_speakers is not None:
        opcoes_dict["falantes_min"] = min_speakers
    if max_speakers is not None:
        opcoes_dict["falantes_max"] = max_speakers

    # Normaliza o volume antes de transcrever/diarizar (ajuda áudio baixo).
    caminho = normalizar_audio(Path(tmp.name))

    job_id = fila.submeter(caminho, opcoes_dict)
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


@app.post("/api/stream/chunk")
async def stream_chunk(
    file: UploadFile = File(...),
    stream_id: str = Form(...),
    seq: int = Form(...),
):
    conteudo = await file.read()
    sufixo = Path(file.filename or "chunk.webm").suffix or ".webm"
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=sufixo)
    tmp.write(conteudo)
    tmp.flush()

    try:
        resultado = transcrever_chunk(Path(tmp.name))
    except Exception as exc:
        raise HTTPException(status_code=500, detail={"error": str(exc)})

    segmentos = [
        {"start": seg["start"], "end": seg["end"], "text": seg["text"]}
        for seg in resultado.segmentos
    ]
    return {"stream_id": stream_id, "seq": seq, "text": resultado.texto, "segments": segmentos}


_PROMPT_ATA_DEFAULT = Path(__file__).parent.parent / "docs" / "PROMPT_ATA.md"


class SummaryRequest(BaseModel):
    transcript: str
    model: str = "sonnet"
    # Prompt customizado (configurações do app). Vazio/None = padrão do PROMPT_ATA.md.
    prompt: str | None = None

    @field_validator("transcript")
    @classmethod
    def transcript_nao_vazio(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("transcript não pode ser vazio")
        return v


# Quantas atas estão sendo geradas agora. A ata é um POST síncrono (sem job na
# fila), então a UI não sabe, ao recarregar, que uma geração está em curso —
# este contador (exposto em /api/summary/active) resolve isso. Thread-safe
# porque endpoints sync do FastAPI rodam num threadpool.
_summary_lock = threading.Lock()
_summaries_ativas = 0


def _inc_summary() -> None:
    global _summaries_ativas
    with _summary_lock:
        _summaries_ativas += 1


def _dec_summary() -> None:
    global _summaries_ativas
    with _summary_lock:
        _summaries_ativas = max(0, _summaries_ativas - 1)


@app.get("/api/summary/active")
def summary_active():
    """Quantas atas estão sendo geradas — a UI desabilita 'Gerar ata' se > 0."""
    return {"active": _summaries_ativas}


def _prompt_padrao() -> str:
    """Corpo do PROMPT_ATA.md (após o primeiro `---`), sem o cabeçalho de
    documentação — senão o CLI trata o texto sobre o próprio arquivo como
    contexto e não gera a ata."""
    prompt_path = Path(os.environ.get("PROMPT_ATA_PATH", str(_PROMPT_ATA_DEFAULT)))
    try:
        template = prompt_path.read_text(encoding="utf-8")
    except FileNotFoundError:
        raise HTTPException(status_code=500, detail={"error": f"PROMPT_ATA.md não encontrado: {prompt_path}"})
    return template.split("\n---\n", 1)[-1].strip()


@app.get("/api/summary/prompt")
def summary_prompt():
    """Prompt padrão da ata — a UI usa como base para o prompt customizado."""
    return {"prompt": _prompt_padrao()}


@app.post("/api/summary")
def gerar_resumo(req: SummaryRequest):
    _inc_summary()
    try:
        corpo = req.prompt.strip() if req.prompt and req.prompt.strip() else _prompt_padrao()
        if "{{TRANSCRICAO}}" in corpo:
            prompt = corpo.replace("{{TRANSCRICAO}}", req.transcript)
        else:
            # Prompt customizado sem placeholder: anexa a transcrição ao fim.
            prompt = f"{corpo}\n\nTranscrição:\n{req.transcript}"
        claude_bin = os.environ.get("CLAUDE_BIN", "claude")
        cmd = [claude_bin, "-p", "--model", req.model]

        try:
            resultado = subprocess.run(
                cmd,
                input=prompt,
                capture_output=True,
                text=True,
                timeout=180,
                # Diretório neutro: evita carregar o CLAUDE.md do projeto, que faria
                # o claude agir como assistente de código em vez de gerar a ata.
                cwd=tempfile.gettempdir(),
            )
        except subprocess.TimeoutExpired:
            raise HTTPException(status_code=504, detail={"error": "Timeout ao executar o claude CLI (>180s)"})

        if resultado.returncode != 0:
            erro = resultado.stderr.strip() or f"claude CLI encerrou com código {resultado.returncode}"
            raise HTTPException(status_code=500, detail={"error": erro})

        return {"markdown": resultado.stdout}
    finally:
        _dec_summary()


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
