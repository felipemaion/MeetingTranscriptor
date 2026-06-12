"""Interface de linha de comando do whisper-transcriber.

Uso:
    transcrever AUDIO.m4a [opções]
    python -m transcrever AUDIO.m4a [opções]
    transcrever --info        # mostra config + checa dependências
"""
from __future__ import annotations

import os
import shutil
import time
from pathlib import Path
from typing import Optional

import typer
from dotenv import load_dotenv
from rich.console import Console
from rich.panel import Panel
from rich.progress import Progress, SpinnerColumn, TextColumn, TimeElapsedColumn
from rich.table import Table

from .formatters import (
    FORMATOS_DISPONIVEIS,
    parse_mapeamento,
    salvar_json,
    salvar_srt,
    salvar_txt,
    salvar_vtt,
)
from .transcriber import Transcritor, opcoes_do_ambiente

console = Console()

FORMATOS_PADRAO = ["txt", "srt", "json"]


def _formatar_duracao(segundos: float) -> str:
    minutos, seg = divmod(int(segundos), 60)
    horas, minutos = divmod(minutos, 60)
    if horas:
        return f"{horas:02d}:{minutos:02d}:{seg:02d}"
    return f"{minutos:02d}:{seg:02d}"


def _mostrar_info() -> None:
    opcoes = opcoes_do_ambiente()

    tabela = Table(title="Configuração atual", border_style="cyan")
    tabela.add_column("Chave", style="bold")
    tabela.add_column("Valor")
    tabela.add_row("Modelo", opcoes.modelo)
    tabela.add_row("Idioma", opcoes.idioma or "auto")
    tabela.add_row("Dispositivo", opcoes.dispositivo)
    tabela.add_row("Compute type", opcoes.compute_type)
    tabela.add_row("Batch size", str(opcoes.batch_size))
    tabela.add_row("CPU threads", str(opcoes.cpu_threads or "auto"))
    tabela.add_row("Diarizar (padrão)", "sim" if opcoes.diarizar else "não")
    tabela.add_row(
        "Faixa de falantes",
        f"{opcoes.falantes_min or '?'} - {opcoes.falantes_max or '?'}",
    )
    console.print(tabela)

    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg:
        console.print(f"[green]✓[/] ffmpeg encontrado: {ffmpeg}")
    else:
        console.print(
            "[red]✗[/] ffmpeg NÃO encontrado. Instale: [bold]brew install ffmpeg[/]"
        )

    try:
        import whisperx
        ver = getattr(whisperx, "__version__", "?")
        console.print(f"[green]✓[/] whisperx instalado (v{ver})")
    except ImportError:
        console.print(
            "[red]✗[/] whisperx NÃO instalado. Rode: pip install -r requirements.txt"
        )

    # Token HF
    token = opcoes.hf_token or os.getenv("HF_TOKEN")
    if token:
        console.print("[green]✓[/] Token HF detectado em variável de ambiente")
    else:
        # checa cache do huggingface-cli
        cache = Path.home() / ".cache" / "huggingface" / "token"
        if cache.exists():
            console.print(f"[green]✓[/] Token HF detectado via cache: {cache}")
        else:
            console.print(
                "[yellow]⚠[/]  Sem token HF. Rode: [bold]huggingface-cli login[/] "
                "(necessário para diarização)"
            )


def main(
    audio: Optional[Path] = typer.Argument(
        None,
        help="Caminho para o arquivo de áudio (m4a, mp3, wav, mp4, ...).",
    ),
    saida_dir: Optional[Path] = typer.Option(
        None, "--saida", "-o", help="Pasta onde salvar os arquivos de saída."
    ),
    modelo: Optional[str] = typer.Option(
        None, "--modelo", "-m", help="Modelo Whisper (override do .env)."
    ),
    idioma: Optional[str] = typer.Option(
        None,
        "--idioma",
        "-l",
        help="Código de idioma (pt, en, es...). Use 'auto' para detectar.",
    ),
    dispositivo: Optional[str] = typer.Option(
        None, "--dispositivo", "-d", help="cpu | cuda"
    ),
    compute_type: Optional[str] = typer.Option(
        None, "--compute", "-c", help="int8 | float16 | float32"
    ),
    batch_size: Optional[int] = typer.Option(
        None, "--batch", help="Batch size (default 8 em CPU)."
    ),
    formatos: list[str] = typer.Option(
        FORMATOS_PADRAO,
        "--formato",
        "-f",
        help="Formatos de saída: txt, srt, vtt, json. Pode repetir.",
    ),
    prompt_inicial: Optional[str] = typer.Option(
        None,
        "--prompt",
        help="Prompt inicial — ajuda o modelo com nomes próprios e jargões.",
    ),
    diarizar: Optional[bool] = typer.Option(
        None,
        "--diarizar/--sem-diarizar",
        help="Liga/desliga identificação de falantes (default: lê do .env).",
    ),
    falantes_min: Optional[int] = typer.Option(
        None, "--falantes-min", help="Número mínimo de falantes esperados."
    ),
    falantes_max: Optional[int] = typer.Option(
        None, "--falantes-max", help="Número máximo de falantes esperados."
    ),
    falantes: Optional[int] = typer.Option(
        None,
        "--falantes",
        "-n",
        help="Atalho: define min e max para o mesmo número exato de falantes.",
    ),
    mapeamento: Optional[str] = typer.Option(
        None,
        "--mapeamento",
        help="Renomeia falantes. Ex: 'SPEAKER_00=Felipe,SPEAKER_01=Ana' "
        "ou caminho para JSON {\"SPEAKER_00\": \"Felipe\"}.",
    ),
    info: bool = typer.Option(
        False, "--info", help="Mostra configuração atual e checa dependências."
    ),
):
    """Transcreve um arquivo de áudio (m4a/mp3/wav/...) localmente, com diarização opcional."""
    load_dotenv()

    if info:
        _mostrar_info()
        raise typer.Exit()

    if audio is None:
        console.print(
            "[yellow]Uso:[/] transcrever AUDIO.m4a [opções]\n"
            "Veja todas as opções com [bold]transcrever --help[/] "
            "ou [bold]transcrever --info[/] para checar dependências."
        )
        raise typer.Exit(code=2)

    if not audio.exists():
        console.print(f"[red]Arquivo não encontrado:[/] {audio}")
        raise typer.Exit(code=2)
    if not audio.is_file():
        console.print(f"[red]Não é um arquivo:[/] {audio}")
        raise typer.Exit(code=2)

    # Monta opções partindo do .env e sobrescreve com flags
    opcoes = opcoes_do_ambiente()
    if modelo:
        opcoes.modelo = modelo
    if idioma:
        opcoes.idioma = None if idioma.lower() == "auto" else idioma
    if dispositivo:
        opcoes.dispositivo = dispositivo
    if compute_type:
        opcoes.compute_type = compute_type
    if batch_size is not None:
        opcoes.batch_size = batch_size
    if diarizar is not None:
        opcoes.diarizar = diarizar
    if falantes is not None:
        opcoes.falantes_min = falantes
        opcoes.falantes_max = falantes
    else:
        if falantes_min is not None:
            opcoes.falantes_min = falantes_min
        if falantes_max is not None:
            opcoes.falantes_max = falantes_max
    opcoes.initial_prompt = prompt_inicial

    # Valida formatos
    formatos = [f.lower() for f in formatos]
    invalidos = [f for f in formatos if f not in FORMATOS_DISPONIVEIS]
    if invalidos:
        console.print(f"[red]Formatos inválidos: {invalidos}[/]")
        raise typer.Exit(code=2)

    mapa_falantes = parse_mapeamento(mapeamento)

    # Pasta de saída
    if saida_dir is None:
        saida_dir = Path(os.getenv("SAIDA_DIR", "./saidas"))
    saida_dir.mkdir(parents=True, exist_ok=True)

    base_nome = audio.stem
    falantes_str = (
        f"{opcoes.falantes_min or '?'}-{opcoes.falantes_max or '?'}"
        if (opcoes.falantes_min or opcoes.falantes_max)
        else "auto"
    )
    console.print(
        Panel.fit(
            f"[bold]Arquivo:[/] {audio}\n"
            f"[bold]Modelo:[/] {opcoes.modelo}  "
            f"[bold]Dispositivo:[/] {opcoes.dispositivo}  "
            f"[bold]Compute:[/] {opcoes.compute_type}\n"
            f"[bold]Idioma:[/] {opcoes.idioma or 'auto'}  "
            f"[bold]Batch:[/] {opcoes.batch_size}  "
            f"[bold]Diarizar:[/] {'sim' if opcoes.diarizar else 'não'} "
            f"({falantes_str} falantes)\n"
            f"[bold]Saída:[/] {saida_dir.resolve()}",
            title="🎙️  Whisper Transcriber",
            border_style="cyan",
        )
    )

    transcritor = Transcritor(opcoes)
    inicio = time.time()

    with Progress(
        SpinnerColumn(),
        TextColumn("[progress.description]{task.description}"),
        TimeElapsedColumn(),
        console=console,
        transient=False,
    ) as progresso:
        task_id = progresso.add_task("Iniciando...", total=None)

        ETAPAS = {
            "load": "📥 Carregando áudio",
            "transcribe": "🗣️  Transcrevendo",
            "align": "🎯 Alinhando palavras",
            "diarize": "👥 Identificando falantes",
            "done": "✅ Finalizando",
        }

        def hook(stage: str, msg: str = ""):
            label = ETAPAS.get(stage, stage)
            progresso.update(task_id, description=f"{label} {msg}")

        try:
            resultado = transcritor.transcrever(audio, progress_hook=hook)
        except KeyboardInterrupt:
            console.print("\n[yellow]Interrompido pelo usuário.[/]")
            raise typer.Exit(code=130)
        except Exception as e:
            console.print(f"\n[red]Erro:[/] {e}")
            raise typer.Exit(code=1)

    elapsed = time.time() - inicio

    # Salva nos formatos pedidos
    arquivos_gerados = []
    for fmt in formatos:
        destino = saida_dir / f"{base_nome}.{fmt}"
        if fmt == "json":
            payload = {
                "arquivo": str(audio),
                "modelo": resultado.modelo,
                "idioma_detectado": resultado.idioma_detectado,
                "duracao_audio": resultado.duracao_audio,
                "tempo_processamento": elapsed,
                "diarizado": resultado.diarizado,
                "falantes_detectados": resultado.falantes_detectados,
                "mapeamento_falantes": mapa_falantes,
                "texto": resultado.texto,
                "segmentos": resultado.segmentos,
            }
            salvar_json(payload, destino)
        elif fmt == "txt":
            salvar_txt(resultado.segmentos, destino, resultado.diarizado, mapa_falantes)
        elif fmt == "srt":
            salvar_srt(resultado.segmentos, destino, resultado.diarizado, mapa_falantes)
        elif fmt == "vtt":
            salvar_vtt(resultado.segmentos, destino, resultado.diarizado, mapa_falantes)
        arquivos_gerados.append(destino)

    # Resumo
    tabela = Table(
        title="✅ Transcrição concluída", show_header=False, border_style="green"
    )
    tabela.add_row("Idioma detectado", str(resultado.idioma_detectado))
    if resultado.duracao_audio:
        tabela.add_row("Duração do áudio", _formatar_duracao(resultado.duracao_audio))
    tabela.add_row("Tempo de processamento", _formatar_duracao(elapsed))
    if resultado.duracao_audio:
        velocidade = resultado.duracao_audio / elapsed if elapsed else 0
        tabela.add_row("Velocidade", f"{velocidade:.2f}x tempo real")
    tabela.add_row("Segmentos", str(len(resultado.segmentos)))
    if resultado.diarizado:
        falantes_label = ", ".join(resultado.falantes_detectados) or "?"
        tabela.add_row(
            "Falantes detectados",
            f"{len(resultado.falantes_detectados)} ({falantes_label})",
        )
    elif opcoes.diarizar:
        tabela.add_row(
            "Diarização", "[yellow]não aplicada — veja avisos abaixo[/]"
        )
    tabela.add_row(
        "Arquivos gerados",
        "\n".join(str(a.resolve()) for a in arquivos_gerados),
    )
    console.print(tabela)

    # Avisos / falhas não-fatais — mostrados de forma persistente para que
    # nada seja perdido na rolagem da barra de progresso.
    if resultado.avisos:
        console.print(
            Panel(
                "\n\n".join(f"• {a}" for a in resultado.avisos),
                title="⚠️  Avisos",
                border_style="yellow",
            )
        )


def main_entry():
    """Ponto de entrada do console_script (pyproject.toml)."""
    typer.run(main)


if __name__ == "__main__":
    main_entry()
