from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


def test_rota_protegida_sem_token():
    r = client.get("/v1/me")
    assert r.status_code == 401
