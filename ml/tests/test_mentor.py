"""Uji offline untuk RAG dan pemantauan rekomendasi."""

import numpy as np
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from src.recommender.dataset import load_products
from src.recommender.evaluate import relevance_metrics
from src.recommender.model import ModelConfig
from src.recommender.monitor import compare
from src.serving import writer
from src.serving.app import get_service


def test_rag(monkeypatch):
    calls = []

    def fake_vectors(texts):
        if len(texts) > 1:
            assert "Dompet ini dibuat dari kombinasi kain tenun" in texts[0]
        calls.append(len(texts))
        return np.ones((len(texts), 2))

    def fake_generate(messages, candidates):
        assert "Dompet ini dibuat dari kombinasi kain tenun" in messages[0]["content"]
        assert "Dompet Baru" in messages[1]["content"]
        return "Dompet Baru berbahan katun."

    monkeypatch.setattr(writer, "vectors", fake_vectors)
    monkeypatch.setattr(writer, "generate_text", fake_generate)
    app = FastAPI()
    writer.register(app, get_service)
    client = TestClient(app)
    path = "/internal/product-description"
    data = dict(name="Dompet Baru", category="aksesori", material="katun")
    assert client.post(path, json={**data, "price": 1}).status_code == 422
    response = client.post(path, json=data)
    assert response.json()["sources"][0] == "dompet-lurik-songket"
    monkeypatch.setattr(
        writer, "generate_text", lambda *_: "Dompet Baru berbahan sutra."
    )
    assert client.post(path, json=data).status_code == 502
    assert calls == [22, 1, 1]


@pytest.mark.parametrize(
    "text", ["Syal Biru harga Rp100", "Syal Biru 30 cm", "Kain Songket emas"]
)
def test_block_claims(text):
    assert not writer.valid(text, {"name": "Syal Biru", "category": "syal"})


def test_monitor():
    products = load_products()
    assert compare(products, products)["rank_changed"] == 0
    changed = [{**p, "material": "Berubah"} for p in products[1:]]
    report = compare(products, changed)
    assert report["changed"] == len(changed)
    assert report["removed"] == 1
    assert report["cases"] == 24


def test_f1_fixed_slots():
    p = load_products()[0]
    rows = [{"occasion": p["occasions"][0], "relevant_slugs": p["slug"]}]
    result = relevance_metrics([p], rows, ModelConfig())
    assert result["f1@3"] == 0.5
