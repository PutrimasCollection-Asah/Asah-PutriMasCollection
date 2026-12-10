"""REST API FastAPI untuk serving model (src/serving/app.py)."""

import json
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient

from src.recommender import ContentModel, load_products
from src.serving.app import app, get_service

ML = Path(__file__).resolve().parents[1]
CLIENT = TestClient(app)
MODEL = ContentModel(load_products())


def test_health_melaporkan_model_yang_dimuat():
    res = CLIENT.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["model"]["products"] == 22
    assert body["model"]["version"] == "content-hybrid-1"


def test_model_yang_disajikan_sama_dengan_artefak_yang_diekspor():
    """Vektor FastAPI = artefak yang dipakai Express (yang sudah diuji paritas dengan Python)."""
    artifact = json.loads((ML / "models" / "content_model.json").read_text(encoding="utf-8"))
    svc = get_service()
    assert [p["slug"] for p in svc.products] == artifact["slugs"]
    assert np.allclose(svc.model.vectors, np.array(artifact["vectors"]), atol=1e-12)


@pytest.mark.parametrize(
    "prefs",
    [
        {"occasion": "pernikahan"},
        {"occasion": "pernikahan", "category": "songket", "priceRange": "premium", "trait": "pewarna-alam"},
        {"occasion": "kasual", "category": "busana", "trait": "bordir"},
        {"occasion": "formal", "category": "syal"},  # tidak ada: alternatif terdekat
        {"occasion": "wisuda", "category": "semua", "priceRange": "hemat"},
    ],
)
def test_rekomendasi_sama_dengan_model(prefs):
    res = CLIENT.post("/v1/recommendations", json={**prefs, "limit": 20})
    assert res.status_code == 200
    body = res.json()
    expected = MODEL.recommend(prefs, limit=20)
    assert [r["slug"] for r in body["items"]] == [r["product"]["slug"] for r in expected]
    assert [r["score"] for r in body["items"]] == [r["score"] for r in expected]
    assert body["total"] == len(expected)
    for item, exp in zip(body["items"], expected):
        assert item["met"] == exp["met"]
        assert item["unmet"] == exp["unmet"]
        assert item["alternative"] == exp["alternative"]
        assert item["similarity"] == pytest.approx(exp["similarity"])


def test_alasan_dalam_bahasa_indonesia():
    res = CLIENT.post(
        "/v1/recommendations",
        json={"occasion": "pernikahan", "category": "songket", "trait": "pewarna-alam", "limit": 1},
    )
    item = res.json()["items"][0]
    assert item["reasons"][0] == "Cocok untuk Pernikahan & Adat"
    assert "Kategori Kain Songket" in item["reasons"]


def test_alternatif_ditandai_saat_kategori_kosong():
    body = CLIENT.post("/v1/recommendations", json={"occasion": "formal", "category": "syal"}).json()
    assert body["alternative"] is True
    assert body["items"] and all(i["alternative"] for i in body["items"])


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"occasion": "ulang-tahun"},
        {"occasion": "pernikahan", "limit": 0},
        {"occasion": "pernikahan", "limit": 21},
        {"occasion": "pernikahan", "warna": "merah"},
    ],
)
def test_input_tidak_valid_ditolak_dengan_format_error_backend(payload):
    res = CLIENT.post("/v1/recommendations", json=payload)
    assert res.status_code == 400
    body = res.json()
    assert body["code"] == "VALIDATION_FAILED"
    assert body["errors"] and "message" in body["errors"][0]


def test_produk_serupa_sama_dengan_model():
    slug = "songket-negara-kausa-karana"
    res = CLIENT.get(f"/v1/products/{slug}/similar", params={"limit": 4})
    assert res.status_code == 200
    items = res.json()["items"]
    expected = MODEL.similar(slug, k=4)
    assert [i["slug"] for i in items] == [s for s, _ in expected]
    assert slug not in [i["slug"] for i in items]


def test_produk_serupa_tidak_dikenal_404():
    res = CLIENT.get("/v1/products/tidak-ada/similar")
    assert res.status_code == 404
    assert res.json() == {"status": 404, "code": "NOT_FOUND", "errors": [{"message": "Produk tidak ditemukan."}]}


def test_swagger_dan_openapi_tersedia():
    assert CLIENT.get("/docs").status_code == 200
    spec = CLIENT.get("/openapi.json").json()
    assert "/v1/recommendations" in spec["paths"]
    assert "/v1/products/{slug}/similar" in spec["paths"]
