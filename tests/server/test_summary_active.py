"""Testes do rastreamento de atas em geração (GET /api/summary/active)."""

from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

import server.app as appmod
from server.app import app

client = TestClient(app)

TRANSCRICAO = "Falante 1: Bom dia."


def test_active_zero_quando_ocioso():
    resp = client.get("/api/summary/active")
    assert resp.status_code == 200
    assert resp.json() == {"active": 0}


def test_active_conta_um_durante_a_geracao():
    """Enquanto o claude CLI roda, /active reflete 1; volta a 0 ao terminar."""
    visto = {}

    def fake_run(*args, **kwargs):
        # No meio da geração, o contador deve estar em 1.
        visto["durante"] = appmod._summaries_ativas
        r = MagicMock()
        r.stdout = "ata"
        r.returncode = 0
        return r

    with patch("server.app.subprocess.run", side_effect=fake_run):
        resp = client.post("/api/summary", json={"transcript": TRANSCRICAO})

    assert resp.status_code == 200
    assert visto["durante"] == 1
    # Após terminar, zera de novo.
    assert client.get("/api/summary/active").json() == {"active": 0}


def test_active_zera_mesmo_com_erro_no_cli():
    """Erro na geração não deve deixar o contador preso em 1."""
    mock_result = MagicMock()
    mock_result.stdout = ""
    mock_result.stderr = "boom"
    mock_result.returncode = 1

    with patch("server.app.subprocess.run", return_value=mock_result):
        client.post("/api/summary", json={"transcript": TRANSCRICAO})

    assert client.get("/api/summary/active").json() == {"active": 0}
