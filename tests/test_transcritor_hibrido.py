"""Fiação do híbrido no Transcritor: com estéreo e pedido >2 falantes, o pyannote
deve rodar SÓ no canal L (remotos) com o teto reduzido em 1 (reservando você), e
o resultado deve combinar canal (você/mic) + vozes remotas.

As fronteiras do whisperx são mockadas — isto trava o ROTEAMENTO (código nosso),
não o comportamento do pyannote (esse é validado em execução real, à parte)."""
import sys
import types
from unittest.mock import MagicMock, patch

import numpy as np

# Importado no topo de propósito: o Transcritor importa diarizacao_canais de
# forma tardia (dentro do método). Sem isto, o patch.dict(sys.modules) que
# injeta o whisperx falso removeria diarizacao_canais do sys.modules ao sair da
# primeira chamada, e a reimportação seguinte criaria outro objeto de módulo —
# fazendo o patch de carregar_estereo não pegar na 2ª chamada.
import transcrever.diarizacao_canais  # noqa: F401
from transcrever.transcriber import OpcoesTranscricao, Transcritor

SR = 16000


def _fake_whisperx(segments):
    """Módulo whisperx falso: transcrição/alinhamento devolvem `segments`."""
    m = types.ModuleType("whisperx")
    m.load_audio = lambda _p: np.zeros(2 * SR, dtype=np.float32)

    modelo = MagicMock()
    modelo.transcribe.return_value = {"segments": segments, "language": "pt"}
    m.load_model = MagicMock(return_value=modelo)
    m.load_align_model = MagicMock(return_value=(MagicMock(), {}))
    m.align = MagicMock(return_value={"segments": segments})

    def _assign(_diar, result):
        # Simula o pyannote subdividindo os remotos: rotula os segmentos da aba.
        for seg in result["segments"]:
            seg["speaker"] = seg.get("_voz_remota")
        return result
    m.assign_word_speakers = _assign
    m.DiarizationPipeline = MagicMock()
    return m


def test_hibrido_roda_pyannote_no_canal_L_com_teto_reduzido(tmp_path):
    # seg0 na aba (remoto A), seg1 na aba (remoto B), seg2 no mic (você).
    segments = [
        {"start": 0.0, "end": 1.0, "text": "a", "_voz_remota": "SPEAKER_00"},
        {"start": 1.0, "end": 2.0, "text": "b", "_voz_remota": "SPEAKER_01"},
        {"start": 2.0, "end": 3.0, "text": "c", "_voz_remota": None},
    ]
    # Canais sintéticos: L forte em 0–2s (dois remotos), R forte em 2–3s (você).
    esquerdo = np.concatenate([np.ones(2 * SR), np.zeros(SR)]).astype(np.float32)
    direito = np.concatenate([np.zeros(2 * SR), np.ones(SR)]).astype(np.float32)

    opcoes = OpcoesTranscricao(
        diarizar=True, diarizar_por_canal=True, falantes_min=4, falantes_max=4,
    )
    fake_pyannote = MagicMock(return_value="diar-fake")
    audio_path = tmp_path / "reuniao.wav"
    audio_path.write_bytes(b"fake")

    with patch.dict(sys.modules, {"whisperx": _fake_whisperx(segments)}), \
         patch("transcrever.diarizacao_canais.carregar_estereo",
               return_value=(esquerdo, direito)), \
         patch("transcrever.transcriber._executar_pyannote", fake_pyannote):
        res = Transcritor(opcoes).transcrever(audio_path)

    # 1) O pyannote rodou no canal L (remotos), NÃO no mix completo.
    args = fake_pyannote.call_args.args
    audio_passado, min_passado, max_passado = args[2], args[3], args[4]
    assert np.array_equal(audio_passado, esquerdo)
    # 2) Teto reduzido em 1 (4 total → 3 remotos; 1 reservado p/ você).
    assert min_passado == 3 and max_passado == 3

    # 3) Resultado combina: 2 remotos subdivididos + você reservado no último.
    falantes = res.falantes_detectados
    assert len(falantes) == 3
    speakers_por_seg = [s["speaker"] for s in res.segmentos]
    assert speakers_por_seg[0] == "SPEAKER_00"      # remoto A
    assert speakers_por_seg[1] == "SPEAKER_01"      # remoto B
    assert speakers_por_seg[2] == "SPEAKER_02"      # você (mic), último índice


def test_ate_dois_falantes_nao_chama_pyannote(tmp_path):
    # Pedido dentro da capacidade dos canais → determinístico, sem pyannote.
    segments = [
        {"start": 0.0, "end": 1.0, "text": "a"},
        {"start": 1.0, "end": 2.0, "text": "b"},
    ]
    esquerdo = np.concatenate([np.ones(SR), np.zeros(SR)]).astype(np.float32)
    direito = np.concatenate([np.zeros(SR), np.ones(SR)]).astype(np.float32)

    opcoes = OpcoesTranscricao(diarizar=True, diarizar_por_canal=True)
    fake_pyannote = MagicMock()
    audio_path = tmp_path / "reuniao.wav"
    audio_path.write_bytes(b"fake")

    with patch.dict(sys.modules, {"whisperx": _fake_whisperx(segments)}), \
         patch("transcrever.diarizacao_canais.carregar_estereo",
               return_value=(esquerdo, direito)), \
         patch("transcrever.transcriber._executar_pyannote", fake_pyannote):
        res = Transcritor(opcoes).transcrever(audio_path)

    fake_pyannote.assert_not_called()
    assert set(res.falantes_detectados) == {"SPEAKER_00", "SPEAKER_01"}


def test_canal_silencioso_cai_para_pyannote_no_mix(tmp_path):
    """Estéreo com a aba (L) muda — ex.: reunião presencial captada só pelo mic —
    deve IGNORAR a separação por canal e rodar o pyannote por voz no mix inteiro,
    com o nº de falantes pedido SEM redução (ninguém é reservado)."""
    segments = [
        {"start": 0.0, "end": 1.0, "text": "a", "_voz_remota": "SPEAKER_00"},
        {"start": 1.0, "end": 2.0, "text": "b", "_voz_remota": "SPEAKER_01"},
        {"start": 2.0, "end": 3.0, "text": "c", "_voz_remota": "SPEAKER_02"},
    ]
    esquerdo = np.zeros(3 * SR, dtype=np.float32)                    # aba muda
    direito = np.full(3 * SR, 0.3, dtype=np.float32)                 # tudo no mic

    fake_wx = _fake_whisperx(segments)
    mix = np.full(3 * SR, 0.15, dtype=np.float32)
    fake_wx.load_audio = lambda _p: mix

    opcoes = OpcoesTranscricao(
        diarizar=True, diarizar_por_canal=True, falantes_min=3, falantes_max=3,
    )
    fake_pyannote = MagicMock(return_value="diar-fake")
    audio_path = tmp_path / "reuniao.wav"
    audio_path.write_bytes(b"fake")

    with patch.dict(sys.modules, {"whisperx": fake_wx}), \
         patch("transcrever.diarizacao_canais.carregar_estereo",
               return_value=(esquerdo, direito)), \
         patch("transcrever.transcriber._executar_pyannote", fake_pyannote):
        res = Transcritor(opcoes).transcrever(audio_path)

    # Pyannote rodou no MIX (não no canal L morto), com min/max = 3 (sem -1).
    args = fake_pyannote.call_args.args
    assert np.array_equal(args[2], mix)
    assert args[3] == 3 and args[4] == 3
    # As 3 vozes vieram da diarização por timbre.
    assert res.falantes_detectados == ["SPEAKER_00", "SPEAKER_01", "SPEAKER_02"]
