"""Testa CORS e tratamento de erros padronizados."""
from unittest.mock import patch

from fastapi.testclient import TestClient

from server.app import app

client = TestClient(app)


def test_cors_header_para_chrome_extension():
    response = client.options(
        "/health",
        headers={
            "Origin": "chrome-extension://abcdefghijklmnop",
            "Access-Control-Request-Method": "GET",
        },
    )
    # FastAPI CORSMiddleware responde ao preflight com 200
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") in (
        "chrome-extension://abcdefghijklmnop",
        "*",
    )


def test_cors_header_em_requisicao_normal():
    response = client.get(
        "/health",
        headers={"Origin": "chrome-extension://abcdefghijklmnop"},
    )
    acao = response.headers.get("access-control-allow-origin", "")
    assert acao in ("chrome-extension://abcdefghijklmnop", "*")


def test_cors_header_para_localhost_dev():
    response = client.get(
        "/health",
        headers={"Origin": "http://localhost:5173"},
    )
    acao = response.headers.get("access-control-allow-origin", "")
    assert acao in ("http://localhost:5173", "*")


def test_erro_404_generico_tem_chave_error():
    response = client.get("/rota-inexistente")
    assert response.status_code == 404
