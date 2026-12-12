"""Diarização determinística por canal — sem ML.

A extensão grava cada lado da conversa em um canal separado (ver
`extension/src/offscreen/audioGraph.ts`):

  - canal **esquerdo (L)**: áudio da aba — os participantes remotos;
  - canal **direito (R)**: o microfone — você.

Quando o áudio chega em **estéreo**, sabemos exatamente quem falou em cada
trecho pelo canal com mais energia — diarização perfeita, sem pyannote e sem
token. Áudio **mono** (gravação `tabOnly`, import de mp3/m4a, vídeo) não carrega
essa informação; nesse caso `carregar_estereo` devolve None e o chamador deve
recorrer ao pyannote.
"""
from __future__ import annotations

import subprocess
from pathlib import Path
from typing import Optional

import numpy as np

SAMPLE_RATE = 16000
# Rótulos no formato "SPEAKER_NN" esperado pela UI de revisão (o usuário pode
# renomear depois). Esquerdo = aba (remoto); direito = microfone (você).
FALANTE_ABA = "SPEAKER_00"
FALANTE_MIC = "SPEAKER_01"

# A diarização por canal só sabe separar aba × microfone: no máximo 2 falantes.
# Reuniões em grupo trazem vários participantes no MESMO canal (a aba), então
# quando o usuário pede mais que isso precisamos de diarização por voz (pyannote).
MAX_FALANTES_POR_CANAL = 2


def excede_capacidade_de_canais(
    falantes_min: Optional[int], falantes_max: Optional[int]
) -> bool:
    """Verdadeiro se o nº de falantes pedido passa do que os 2 canais separam.

    A separação por canal só distingue aba (remotos) × microfone (você) = 2
    falantes. Se o usuário sabe que há mais (ex.: 5 numa call em grupo), a
    diarização por canal é insuficiente e o chamador deve recorrer ao pyannote.
    """
    return any(
        n is not None and n > MAX_FALANTES_POR_CANAL
        for n in (falantes_min, falantes_max)
    )


def carregar_estereo(
    caminho: Path,
    sample_rate: int = SAMPLE_RATE,
) -> Optional[tuple[np.ndarray, np.ndarray]]:
    """Decodifica o áudio em dois canais float32 (esquerdo, direito) via ffmpeg.

    Devolve None — sinalizando "use o pyannote" — quando o áudio não é estéreo
    (1 canal) ou a decodificação falha por qualquer motivo. Nunca levanta.
    """
    if _num_canais(caminho) != 2:
        return None

    cmd = [
        "ffmpeg", "-v", "error", "-i", str(caminho),
        "-f", "f32le", "-ac", "2", "-ar", str(sample_rate), "-",
    ]
    try:
        resultado = subprocess.run(cmd, capture_output=True, timeout=300)
    except Exception:
        return None
    if resultado.returncode != 0 or not resultado.stdout:
        return None

    intercalado = np.frombuffer(resultado.stdout, dtype=np.float32)
    if intercalado.size < 2:
        return None
    # Descarta uma eventual amostra ímpar antes de desintercalar L/R.
    intercalado = intercalado[: intercalado.size - (intercalado.size % 2)]
    pares = intercalado.reshape(-1, 2)
    return pares[:, 0].copy(), pares[:, 1].copy()


def _num_canais(caminho: Path) -> int:
    cmd = [
        "ffprobe", "-v", "error", "-select_streams", "a:0",
        "-show_entries", "stream=channels", "-of", "csv=p=0", str(caminho),
    ]
    try:
        resultado = subprocess.run(cmd, capture_output=True, timeout=30, text=True)
        return int(resultado.stdout.strip())
    except Exception:
        return 0


def atribuir_falantes_por_canal(
    esquerdo: np.ndarray,
    direito: np.ndarray,
    sample_rate: int,
    segmentos: list[dict],
) -> list[Optional[str]]:
    """Rotula cada segmento pelo canal de maior energia na janela [start, end].

    Devolve uma lista alinhada a `segmentos` com FALANTE_ABA, FALANTE_MIC ou
    None (silêncio / janela fora do áudio).
    """
    return [
        _falante_da_janela(
            esquerdo,
            direito,
            int(float(seg.get("start", 0.0)) * sample_rate),
            int(float(seg.get("end", 0.0)) * sample_rate),
        )
        for seg in segmentos
    ]


def combinar_falantes(
    rotulos_canal: list[Optional[str]],
    rotulos_voz: list[Optional[str]],
) -> list[Optional[str]]:
    """Combina a separação por canal (você × remotos) com a subdivisão por voz.

    A separação por canal é 100% confiável para "você (microfone) × remotos
    (aba)", mas não distingue um remoto do outro — todos chegam mixados no mesmo
    canal da aba. O pyannote entra só para SUBDIVIDIR os remotos; aqui juntamos:

      - segmento no microfone (``FALANTE_MIC``) → um falante único reservado
        (você), sempre no ÚLTIMO índice, para nunca se confundir com um remoto;
      - segmento na aba (``FALANTE_ABA``) → o falante que o pyannote atribuiu
        àquele trecho (``rotulos_voz``), renumerado de forma contígua;
      - silêncio (``None`` no canal) → ``None``.

    Se o pyannote não subdividiu ninguém (``rotulos_voz`` todo ``None``), degrada
    graciosamente para o comportamento de 2 falantes (você × remotos).

    Args:
        rotulos_canal: rótulo de canal por segmento (FALANTE_ABA/FALANTE_MIC/None).
        rotulos_voz: rótulo de voz do pyannote por segmento (só vale na aba).

    Returns:
        Lista alinhada aos segmentos com rótulos ``SPEAKER_NN`` finais (ou None).
    """
    # Rótulos de voz que aparecem em segmentos remotos (aba), ordenados para
    # renumeração determinística.
    remotos_brutos = sorted(
        {voz for canal, voz in zip(rotulos_canal, rotulos_voz)
         if canal == FALANTE_ABA and voz}
    )
    mapa_remoto = {orig: f"SPEAKER_{i:02d}" for i, orig in enumerate(remotos_brutos)}

    tem_aba = any(canal == FALANTE_ABA for canal in rotulos_canal)
    if mapa_remoto:
        n_remotos = len(mapa_remoto)
    elif tem_aba:
        n_remotos = 1  # há remotos, mas o pyannote não os subdividiu
    else:
        n_remotos = 0  # ninguém remoto — só você
    rotulo_mic = f"SPEAKER_{n_remotos:02d}"

    finais: list[Optional[str]] = []
    for canal, voz in zip(rotulos_canal, rotulos_voz):
        if canal is None:
            finais.append(None)
        elif canal == FALANTE_MIC:
            finais.append(rotulo_mic)
        else:  # FALANTE_ABA — remoto; sem rótulo do pyannote cai no 1º remoto.
            finais.append(mapa_remoto.get(voz, "SPEAKER_00"))
    return finais


def canal_silencioso(canal: np.ndarray, limiar_rms: float = 1e-3) -> bool:
    """Diz se o canal só tem silêncio/ruído de fundo (RMS abaixo de ~-60 dBFS).

    Um canal mudo (reunião presencial só no mic, aba sem áudio) faria a
    diarização por canal colapsar tudo num falante só — melhor detectar e
    separar por voz no áudio completo.
    """
    if canal.size == 0:
        return True
    rms = float(np.sqrt(np.mean(np.square(canal, dtype=np.float64))))
    return rms < limiar_rms


def _energia(canal: np.ndarray, inicio: int, fim: int) -> float:
    trecho = canal[max(0, inicio):max(0, fim)]
    if trecho.size == 0:
        return 0.0
    return float(np.sqrt(np.mean(np.square(trecho))))


def _falante_da_janela(
    esquerdo: np.ndarray, direito: np.ndarray, inicio: int, fim: int
) -> Optional[str]:
    energia_esq = _energia(esquerdo, inicio, fim)
    energia_dir = _energia(direito, inicio, fim)
    if energia_esq == 0.0 and energia_dir == 0.0:
        return None
    return FALANTE_ABA if energia_esq >= energia_dir else FALANTE_MIC
