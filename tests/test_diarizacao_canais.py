"""Testes da diarização por canal (transcrever/diarizacao_canais.py)."""

import shutil
import wave
from pathlib import Path

import numpy as np
import pytest

from transcrever.diarizacao_canais import (
    FALANTE_ABA,
    FALANTE_MIC,
    MAX_FALANTES_POR_CANAL,
    atribuir_falantes_por_canal,
    carregar_estereo,
    excede_capacidade_de_canais,
)

SR = 16000


# ---------- excede_capacidade_de_canais (roteamento canal × pyannote) ----------

def test_sem_dica_de_falantes_nao_excede():
    # Sem pedido explícito, a diarização por canal (2 falantes) serve.
    assert excede_capacidade_de_canais(None, None) is False


def test_pedido_dentro_da_capacidade_nao_excede():
    assert excede_capacidade_de_canais(2, 2) is False
    assert excede_capacidade_de_canais(1, 1) is False


def test_pedido_acima_de_dois_excede():
    # Pedi 5 falantes: 2 canais não bastam → precisa de pyannote (voz).
    assert excede_capacidade_de_canais(5, 5) is True


def test_basta_um_dos_limites_acima_da_capacidade():
    assert excede_capacidade_de_canais(None, 3) is True
    assert excede_capacidade_de_canais(3, None) is True


def test_constante_de_capacidade_e_dois():
    assert MAX_FALANTES_POR_CANAL == 2


def _seg(start: float, end: float) -> dict:
    return {"start": start, "end": end}


# ---------- atribuir_falantes_por_canal (função pura) ----------

def test_voz_so_no_canal_esquerdo_vai_para_aba():
    esquerdo = np.ones(SR, dtype=np.float32)
    direito = np.zeros(SR, dtype=np.float32)
    assert atribuir_falantes_por_canal(esquerdo, direito, SR, [_seg(0.0, 1.0)]) == [FALANTE_ABA]


def test_voz_so_no_canal_direito_vai_para_mic():
    esquerdo = np.zeros(SR, dtype=np.float32)
    direito = np.ones(SR, dtype=np.float32)
    assert atribuir_falantes_por_canal(esquerdo, direito, SR, [_seg(0.0, 1.0)]) == [FALANTE_MIC]


def test_escolhe_o_canal_de_maior_energia_por_janela():
    # 0–1s: esquerdo mais forte; 1–2s: direito mais forte (com vazamento leve).
    esquerdo = np.concatenate([np.ones(SR), np.full(SR, 0.1)]).astype(np.float32)
    direito = np.concatenate([np.full(SR, 0.1), np.ones(SR)]).astype(np.float32)
    rotulos = atribuir_falantes_por_canal(esquerdo, direito, SR, [_seg(0.0, 1.0), _seg(1.0, 2.0)])
    assert rotulos == [FALANTE_ABA, FALANTE_MIC]


def test_silencio_total_no_segmento_retorna_none():
    esquerdo = np.zeros(SR, dtype=np.float32)
    direito = np.zeros(SR, dtype=np.float32)
    assert atribuir_falantes_por_canal(esquerdo, direito, SR, [_seg(0.0, 1.0)]) == [None]


def test_conversa_estereo_detecta_dois_falantes():
    esquerdo = np.concatenate([np.ones(SR), np.zeros(SR)]).astype(np.float32)
    direito = np.concatenate([np.zeros(SR), np.ones(SR)]).astype(np.float32)
    rotulos = atribuir_falantes_por_canal(esquerdo, direito, SR, [_seg(0.0, 1.0), _seg(1.0, 2.0)])
    assert {r for r in rotulos if r} == {FALANTE_ABA, FALANTE_MIC}


def test_janela_fora_do_audio_retorna_none():
    esquerdo = np.ones(SR, dtype=np.float32)
    direito = np.ones(SR, dtype=np.float32)
    # Segmento começa depois do fim do áudio (1 s).
    assert atribuir_falantes_por_canal(esquerdo, direito, SR, [_seg(5.0, 6.0)]) == [None]


# ---------- carregar_estereo (integração com ffmpeg) ----------

requer_ffmpeg = pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="ffmpeg ausente")


def _escrever_wav(path: Path, esquerdo: np.ndarray, direito: np.ndarray, canais: int = 2, sr: int = SR) -> None:
    if canais == 2:
        inter = np.stack([esquerdo, direito], axis=1).reshape(-1)
    else:
        inter = esquerdo
    pcm = (np.clip(inter, -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(canais)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


@requer_ffmpeg
def test_carregar_estereo_devolve_dois_canais(tmp_path):
    p = tmp_path / "estereo.wav"
    _escrever_wav(p, np.ones(SR, np.float32), np.zeros(SR, np.float32))
    canais = carregar_estereo(p)
    assert canais is not None
    esquerdo, direito = canais
    assert float(np.abs(esquerdo).mean()) > 0.5
    assert float(np.abs(direito).mean()) < 0.01


@requer_ffmpeg
def test_carregar_estereo_de_audio_mono_devolve_none(tmp_path):
    p = tmp_path / "mono.wav"
    _escrever_wav(p, np.ones(SR, np.float32), np.zeros(0, np.float32), canais=1)
    assert carregar_estereo(p) is None


def test_carregar_estereo_arquivo_inexistente_devolve_none(tmp_path):
    assert carregar_estereo(tmp_path / "nao_existe.wav") is None
