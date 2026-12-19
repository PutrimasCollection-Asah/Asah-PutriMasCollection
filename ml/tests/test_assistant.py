import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from src.assistant import features, predict
from src.serving.app import app

ROOT = Path(__file__).resolve().parents[1]
models = json.loads((ROOT / "models/assistant.json").read_text(encoding="utf8"))
cases = json.loads((ROOT / "data/eval/assistant.json").read_text(encoding="utf8"))
client = TestClient(app)


def request(text):
    return {"version": models["version"], **{
        task: features(text, models[task]) for task in ("intent", "sentiment")
    }}


def test_export_and_serving():
    assert models == json.loads((ROOT.parent / "frontend/src/data/assistant.generated.json").read_text(encoding="utf8"))
    assert cases["version"] == models["version"]
    assert "/internal/assistant" in client.get("/openapi.json").json()["paths"]
    for row in cases["cases"]:
        payload = request(row["text"])
        result = client.post("/internal/assistant", json=payload)
        assert result.status_code == 200
        task = row["task"]
        assert result.json()[task] == predict(payload[task], models[task])
        if row["split"] == "Dasar":
            assert result.json()[task] == row["expected"]


@pytest.mark.parametrize("change,status", [
    ({"intent":[-1]},400), ({"intent":[True]},400), ({"sentiment":[6000]},400),
    ({"intent":[1]*201},400), ({"text":"rahasia"},400), ({"version":"0"*16},409),
])
def test_reject_invalid(change,status):
    assert client.post("/internal/assistant",json={**request("harga kain"),**change}).status_code == status


def test_review_is_explicit():
    pytest.importorskip("streamlit")
    from dashboard.assistant_review import review_labels
    from src.recommender.evaluate import load_relevance, relevance_metrics
    from src.recommender.dataset import load_products
    from src.recommender.model import ModelConfig

    products = load_products()
    slugs = {p["slug"] for p in products}
    rows = load_relevance()
    assert review_labels(rows, {}, slugs) == []
    selected = {i:r["relevant_slugs"].split(";") for i,r in enumerate(rows)}
    assert len(selected) == 24
    assert review_labels(rows, selected, slugs) == rows
    assert relevance_metrics(products, rows, ModelConfig())["f1@3"] == 0.694
    with pytest.raises(ValueError):
        review_labels(rows, {0:["unknown"]}, slugs)
