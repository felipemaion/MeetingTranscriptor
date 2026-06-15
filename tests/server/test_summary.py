"""Testes para POST /api/summary (B8)."""

import subprocess
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from server.app import app

client = TestClient(app)

TRANSCRICAO = "Falante 1: Bom dia.\nFalante 2: Olá, tudo bem?"


def test_summary_retorna_markdown(tmp_path, monkeypatch):
    """Deve chamar o claude CLI via stdin e devolver {markdown}."""
    mock_result = MagicMock()
    mock_result.stdout = "## Objetivo\nReunião de boas-vindas.\n"
    mock_result.returncode = 0

    with patch("server.app.subprocess.run", return_value=mock_result) as mock_run:
        resp = client.post("/api/summary", json={"transcript": TRANSCRICAO})

    assert resp.status_code == 200
    assert resp.json() == {"markdown": "## Objetivo\nReunião de boas-vindas.\n"}

    # Verifica que o CLI foi invocado com stdin (não arg)
    call_kwargs = mock_run.call_args
    assert call_kwargs.kwargs.get("input") is not None
    assert "{{TRANSCRICAO}}" not in call_kwargs.kwargs["input"]
    assert TRANSCRICAO in call_kwargs.kwargs["input"]


def test_summary_usa_model_padrao():
    """Sem model no body, usa 'sonnet'."""
    mock_result = MagicMock()
    mock_result.stdout = "ata"
    mock_result.returncode = 0

    with patch("server.app.subprocess.run", return_value=mock_result) as mock_run:
        client.post("/api/summary", json={"transcript": TRANSCRICAO})

    args = mock_run.call_args.args[0]
    assert "--model" in args
    idx = args.index("--model")
    assert args[idx + 1] == "sonnet"


def test_summary_aceita_model_customizado():
    """model no body deve ser repassado ao CLI."""
    mock_result = MagicMock()
    mock_result.stdout = "ata haiku"
    mock_result.returncode = 0

    with patch("server.app.subprocess.run", return_value=mock_result) as mock_run:
        client.post("/api/summary", json={"transcript": TRANSCRICAO, "model": "haiku"})

    args = mock_run.call_args.args[0]
    idx = args.index("--model")
    assert args[idx + 1] == "haiku"


def test_summary_usa_claude_bin_env(monkeypatch):
    """CLAUDE_BIN env deve substituir o binário padrão."""
    monkeypatch.setenv("CLAUDE_BIN", "/usr/local/bin/my-claude")
    mock_result = MagicMock()
    mock_result.stdout = "ata"
    mock_result.returncode = 0

    with patch("server.app.subprocess.run", return_value=mock_result) as mock_run:
        client.post("/api/summary", json={"transcript": TRANSCRICAO})

    args = mock_run.call_args.args[0]
    assert args[0] == "/usr/local/bin/my-claude"


def test_summary_erro_cli_retorna_500():
    """Erro no CLI (returncode != 0) deve retornar 500 com {error}."""
    mock_result = MagicMock()
    mock_result.stdout = ""
    mock_result.stderr = "claude: command not found"
    mock_result.returncode = 1

    with patch("server.app.subprocess.run", return_value=mock_result):
        resp = client.post("/api/summary", json={"transcript": TRANSCRICAO})

    assert resp.status_code == 500
    assert "error" in resp.json()["detail"]


def test_summary_timeout_retorna_504():
    """Timeout do subprocess deve retornar 504."""
    with patch("server.app.subprocess.run", side_effect=subprocess.TimeoutExpired("claude", 180)):
        resp = client.post("/api/summary", json={"transcript": TRANSCRICAO})

    assert resp.status_code == 504
    assert "error" in resp.json()["detail"]


def test_summary_transcript_vazio_retorna_422():
    """Transcrição vazia deve ser rejeitada com 422."""
    resp = client.post("/api/summary", json={"transcript": ""})
    assert resp.status_code == 422


def test_summary_prompt_ata_nao_encontrado(monkeypatch, tmp_path):
    """Se PROMPT_ATA.md não existe, retorna 500."""
    monkeypatch.setenv("PROMPT_ATA_PATH", str(tmp_path / "nao_existe.md"))
    resp = client.post("/api/summary", json={"transcript": TRANSCRICAO})
    assert resp.status_code == 500
    assert "error" in resp.json()["detail"]
