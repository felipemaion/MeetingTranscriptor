"""Núcleo de transcrição + diarização usando WhisperX.

WhisperX combina:
  1. faster-whisper para transcrição (em CTranslate2)
  2. wav2vec2 para alinhamento preciso por palavra
  3. pyannote.audio para diarização (quem falou)
"""
from __future__ import annotations

import os
import warnings
from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional

# O pipeline entrega áudio pré-carregado em memória para o pyannote, então o
# torchcodec não é usado. O aviso "torchcodec is not installed correctly"
# emitido pelo pyannote.audio é inofensivo aqui — silenciamos para não poluir.
warnings.filterwarnings(
    "ignore", category=UserWarning, module=r"pyannote\.audio\.core\.io"
)


@dataclass
class OpcoesTranscricao:
    modelo: str = "large-v3"
    idioma: Optional[str] = "pt"
    dispositivo: str = "cpu"            # cpu | cuda
    compute_type: str = "int8"          # int8 | float16 | float32
    batch_size: int = 8
    cpu_threads: int = 0
    initial_prompt: Optional[str] = None
    download_root: Optional[str] = None

    # Diarização
    diarizar: bool = True
    # Diarização por canal (sem ML): quando o áudio é estéreo, a extensão grava
    # a aba no canal esquerdo e o microfone no direito — daí sabemos quem falou
    # sem pyannote. Ligado pelo servidor (gravações da extensão); desligado por
    # padrão para não dividir falantes errado em áudio estéreo genérico (CLI).
    # Áudio mono cai sempre no pyannote.
    diarizar_por_canal: bool = False
    falantes_min: Optional[int] = None
    falantes_max: Optional[int] = None
    hf_token: Optional[str] = None
    # Modelo pyannote usado na diarização. Padrão fixa o 3.1 (gated, mas
    # amplamente liberado) em vez do default novo do whisperx 3.8+
    # (community-1), que exigiria aceitar novos termos.
    modelo_diarizacao: str = "pyannote/speaker-diarization-3.1"


@dataclass
class ResultadoTranscricao:
    texto: str
    segmentos: list[dict] = field(default_factory=list)
    idioma_detectado: Optional[str] = None
    duracao_audio: Optional[float] = None
    modelo: Optional[str] = None
    diarizado: bool = False
    falantes_detectados: list[str] = field(default_factory=list)
    # Mensagens de aviso/falha não-fatais (ex: diarização falhou). Mostradas
    # no resumo final para que nada seja "engolido" pela barra de progresso.
    avisos: list[str] = field(default_factory=list)


def _menos_um(n: Optional[int]) -> Optional[int]:
    """Reserva 1 falante para você (microfone) ao pedir remotos ao pyannote.

    No híbrido, o canal já garante que você é um falante à parte; o pyannote só
    precisa subdividir os remotos. Se o usuário pediu N no total, pedimos N-1 ao
    pyannote (mínimo 1). ``None`` (sem dica) permanece ``None``.
    """
    if n is None:
        return None
    return max(1, n - 1)


def _executar_pyannote(whisperx, opcoes, audio, falantes_min, falantes_max, avisos):
    """Roda o pyannote sobre ``audio`` (np.ndarray mono 16 kHz) e devolve os
    segmentos de diarização, ou ``None`` se não houver token ou se falhar
    (registrando o motivo em ``avisos``). Não levanta.

    Ordem de precedência do token: opção explícita → ``HF_TOKEN`` (.env) → login
    cacheado do ``huggingface-cli login``.
    """
    token = opcoes.hf_token or os.getenv("HF_TOKEN")
    if not token:
        try:
            from huggingface_hub import HfFolder
            token = HfFolder.get_token()
        except Exception:
            token = None
    if not token:
        avisos.append(
            "Diarização ignorada: nenhum token Hugging Face encontrado. "
            "Rode 'huggingface-cli login' ou defina HF_TOKEN no .env."
        )
        return None

    try:
        # Compatível com whisperx 3.1+ (DiarizationPipeline) e 3.4+
        # (whisperx.diarize.DiarizationPipeline).
        if hasattr(whisperx, "DiarizationPipeline"):
            DiarPipe = whisperx.DiarizationPipeline
        else:
            from whisperx.diarize import DiarizationPipeline as DiarPipe

        # O nome do parâmetro do token mudou entre versões: 3.1.x usa
        # `use_auth_token`, 3.3+ usa `token`. Descobrimos por introspecção.
        import inspect
        init_params = inspect.signature(DiarPipe.__init__).parameters
        if "token" in init_params:
            token_kwarg = {"token": token}
        else:
            token_kwarg = {"use_auth_token": token}

        # whisperx 3.8+ usa por padrão o modelo gated community-1. Fixamos o
        # modelo via opção/env (padrão: 3.1) para não obrigar o usuário a aceitar
        # novos termos a cada atualização. Só passamos `model_name` se aceito.
        if opcoes.modelo_diarizacao and "model_name" in init_params:
            token_kwarg["model_name"] = opcoes.modelo_diarizacao

        diar_model = DiarPipe(device=opcoes.dispositivo, **token_kwarg)
        diar_kwargs = {}
        if falantes_min is not None:
            diar_kwargs["min_speakers"] = falantes_min
        if falantes_max is not None:
            diar_kwargs["max_speakers"] = falantes_max

        diar_segments = diar_model(audio, **diar_kwargs)
        del diar_model
        return diar_segments
    except Exception as e:
        msg = str(e)
        dica = ""
        if "401" in msg or "403" in msg or "gated" in msg.lower() or "awaiting" in msg.lower():
            dica = (
                " → Você precisa aceitar os termos em "
                "huggingface.co/pyannote/speaker-diarization-3.1 e "
                "huggingface.co/pyannote/segmentation-3.0 com a mesma "
                "conta do seu token."
            )
        avisos.append(f"Diarização falhou: {msg}{dica}")
        return None


class Transcritor:
    """Wrapper sobre WhisperX (transcrição + alinhamento + diarização)."""

    def __init__(self, opcoes: OpcoesTranscricao):
        self.opcoes = opcoes

    def transcrever(
        self,
        caminho_audio: Path,
        progress_hook=None,
    ) -> ResultadoTranscricao:
        """Transcreve o arquivo (e opcionalmente diariza).

        Args:
            caminho_audio: caminho para o áudio (m4a, mp3, wav, mp4, ...).
            progress_hook: função opcional `cb(stage: str, msg: str)` chamada
                em cada etapa do pipeline ('load', 'transcribe', 'align',
                'diarize', 'done').
        """
        if not caminho_audio.exists():
            raise FileNotFoundError(f"Áudio não encontrado: {caminho_audio}")

        try:
            import whisperx
        except ImportError as e:
            raise ImportError(
                "whisperx não está instalado. "
                "Rode: pip install -r requirements.txt"
            ) from e

        opcoes = self.opcoes
        avisos: list[str] = []

        def _stage(nome: str, msg: str = ""):
            if progress_hook:
                progress_hook(nome, msg)

        # ---------- 1. Carregar áudio ----------
        _stage("load", f"Carregando áudio: {caminho_audio.name}")
        audio = whisperx.load_audio(str(caminho_audio))
        duracao = float(len(audio)) / 16000.0  # whisperx força 16 kHz mono

        # ---------- 2. Transcrição (faster-whisper) ----------
        _stage("transcribe", f"Transcrevendo com {opcoes.modelo}...")
        asr_options = {}
        if opcoes.initial_prompt:
            asr_options["initial_prompt"] = opcoes.initial_prompt

        # IMPORTANTE: threads precisa ser int (0 = auto no CTranslate2).
        # Passar None quebra o construtor do ctranslate2.Whisper.
        modelo_whisper = whisperx.load_model(
            opcoes.modelo,
            device=opcoes.dispositivo,
            compute_type=opcoes.compute_type,
            language=opcoes.idioma,
            asr_options=asr_options or None,
            download_root=opcoes.download_root,
            threads=opcoes.cpu_threads,
        )

        result = modelo_whisper.transcribe(
            audio,
            batch_size=opcoes.batch_size,
            language=opcoes.idioma,
        )
        idioma_detectado = result.get("language") or opcoes.idioma

        # libera memória do modelo grande
        del modelo_whisper

        # ---------- 3. Alinhamento (wav2vec2) ----------
        # O alinhamento gera timestamps por palavra, que a diarização usa para
        # mapear cada palavra a um falante. Se ele falhar, a diarização fica
        # bem menos precisa (ou não atribui falante nenhum).
        _stage("align", "Alinhando por palavra...")
        alinhado = False
        try:
            align_model, metadata = whisperx.load_align_model(
                language_code=idioma_detectado,
                device=opcoes.dispositivo,
            )
            result = whisperx.align(
                result["segments"],
                align_model,
                metadata,
                audio,
                opcoes.dispositivo,
                return_char_alignments=False,
            )
            alinhado = True
            del align_model
        except Exception as e:
            avisos.append(
                f"Alinhamento por palavra falhou ({e}). A diarização pode "
                f"ficar imprecisa ou não atribuir falantes."
            )

        # ---------- 4. Diarização ----------
        falantes_detectados: list[str] = []
        diarizado = False
        if opcoes.diarizar:
            _stage("diarize", "Identificando falantes...")

        from .diarizacao_canais import (
            SAMPLE_RATE,
            atribuir_falantes_por_canal,
            canal_silencioso,
            carregar_estereo,
            combinar_falantes,
            excede_capacidade_de_canais,
        )

        # Gravações da extensão trazem aba (L) e microfone (R) em canais
        # separados. Só carregamos o estéreo se a diarização por canal estiver
        # habilitada; áudio mono (import, tabOnly) devolve None e cai no pyannote.
        estereo = None
        if opcoes.diarizar and opcoes.diarizar_por_canal:
            estereo = carregar_estereo(caminho_audio)

        # Canal mudo (ex.: presencial captado só pelo mic) faria a separação por
        # canal juntar todo mundo num falante só — melhor separar por voz.
        if estereo is not None and any(canal_silencioso(c) for c in estereo):
            avisos.append(
                "Um dos canais está silencioso — diarização por canal desativada; "
                "separando por voz no áudio completo."
            )
            estereo = None

        if opcoes.diarizar and estereo is not None:
            # ----- 4a. Diarização com canais (você × remotos) -----
            esquerdo, direito = estereo
            segmentos_res = result.get("segments", [])
            rotulos_canal = atribuir_falantes_por_canal(
                esquerdo, direito, SAMPLE_RATE, segmentos_res
            )
            if not excede_capacidade_de_canais(opcoes.falantes_min, opcoes.falantes_max):
                # ≤2 falantes: o canal já resolve, determinístico e sem token.
                rotulos_finais = rotulos_canal
            else:
                # Híbrido: o canal garante você (mic) × remotos (aba), mas todos
                # os remotos chegam mixados na MESMA aba. Rodamos o pyannote só
                # no canal L (remotos isolados, sem sua voz) para SUBDIVIDI-LOS,
                # reservando 1 falante para você. Ver combinar_falantes.
                diar = _executar_pyannote(
                    whisperx, opcoes, esquerdo,
                    _menos_um(opcoes.falantes_min), _menos_um(opcoes.falantes_max),
                    avisos,
                )
                if diar is not None:
                    result = whisperx.assign_word_speakers(diar, result)
                    segmentos_res = result.get("segments", [])
                    rotulos_voz = [seg.get("speaker") for seg in segmentos_res]
                    rotulos_finais = combinar_falantes(rotulos_canal, rotulos_voz)
                else:
                    # pyannote indisponível/falhou → degrada para você × remotos.
                    rotulos_finais = rotulos_canal

            for seg, rotulo in zip(segmentos_res, rotulos_finais):
                seg["speaker"] = rotulo
                for palavra in seg.get("words", []) or []:
                    palavra["speaker"] = rotulo
            falantes_detectados = sorted({r for r in rotulos_finais if r})
            diarizado = bool(falantes_detectados)
            if not diarizado:
                avisos.append(
                    "Diarização por canal não atribuiu falantes (áudio em silêncio?)."
                )

        elif opcoes.diarizar:
            # ----- 4b. Diarização por voz (pyannote) sobre o mix mono -----
            # Áudio mono (import, tabOnly) ou canal desligado: sem separação
            # física, o pyannote separa por timbre no mix completo.
            diar = _executar_pyannote(
                whisperx, opcoes, audio,
                opcoes.falantes_min, opcoes.falantes_max, avisos,
            )
            if diar is not None:
                result = whisperx.assign_word_speakers(diar, result)
                falantes_detectados = sorted({
                    seg.get("speaker") for seg in result.get("segments", [])
                    if seg.get("speaker")
                })
                if falantes_detectados:
                    diarizado = True
                else:
                    avisos.append(
                        "A diarização rodou, mas nenhum falante foi atribuído "
                        "aos segmentos. Causa mais provável: o alinhamento por "
                        "palavra falhou (veja aviso acima)."
                    )

        # ---------- 5. Empacotar resultado ----------
        _stage("done", "Concluído")
        segmentos = []
        partes_texto = []
        for seg in result.get("segments", []):
            seg_dict = {
                "start": float(seg.get("start", 0.0)),
                "end": float(seg.get("end", 0.0)),
                "text": seg.get("text", "").strip(),
                "speaker": seg.get("speaker"),
            }
            if "words" in seg and seg["words"]:
                seg_dict["words"] = [
                    {
                        "start": float(w.get("start", 0.0)) if w.get("start") is not None else None,
                        "end": float(w.get("end", 0.0)) if w.get("end") is not None else None,
                        "word": w.get("word", ""),
                        "speaker": w.get("speaker"),
                        "score": float(w["score"]) if w.get("score") is not None else None,
                    }
                    for w in seg["words"]
                ]
            segmentos.append(seg_dict)
            partes_texto.append(seg_dict["text"])

        return ResultadoTranscricao(
            texto=" ".join(partes_texto).strip(),
            segmentos=segmentos,
            idioma_detectado=idioma_detectado,
            duracao_audio=duracao,
            modelo=opcoes.modelo,
            diarizado=diarizado,
            falantes_detectados=falantes_detectados,
            avisos=avisos,
        )


def opcoes_do_ambiente() -> OpcoesTranscricao:
    """Carrega a configuração padrão do .env."""
    def _int_opt(env: str) -> Optional[int]:
        val = os.getenv(env)
        if not val:
            return None
        try:
            return int(val)
        except ValueError:
            return None

    diarizar_env = os.getenv("DIARIZAR", "1").strip().lower() in {"1", "true", "yes", "sim"}

    return OpcoesTranscricao(
        modelo=os.getenv("WHISPER_MODEL", "large-v3"),
        idioma=os.getenv("WHISPER_LANGUAGE", "pt") or None,
        dispositivo=os.getenv("WHISPER_DEVICE", "cpu"),
        compute_type=os.getenv("WHISPER_COMPUTE_TYPE", "int8"),
        batch_size=int(os.getenv("WHISPER_BATCH_SIZE", "8") or 8),
        cpu_threads=int(os.getenv("WHISPER_CPU_THREADS", "0") or 0),
        download_root=os.getenv("WHISPER_DOWNLOAD_ROOT") or None,
        diarizar=diarizar_env,
        falantes_min=_int_opt("FALANTES_MIN"),
        falantes_max=_int_opt("FALANTES_MAX"),
        hf_token=os.getenv("HF_TOKEN") or None,
        modelo_diarizacao=os.getenv("DIARIZE_MODEL", "pyannote/speaker-diarization-3.1"),
    )
