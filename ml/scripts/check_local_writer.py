"""Uji model terpasang secara nyata, tanpa membuka port FastAPI atau menulis ke Neon."""
import argparse
import os
from pathlib import Path
import sys


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--engine", choices=["transformers", "agno-ollama"], required=True)
    args = parser.parse_args()
    os.environ.update(
        LOCAL_ENGINE=args.engine,
        LOCAL_WRITER="1",
        HF_HUB_OFFLINE="1",
        AGNO_TELEMETRY="false",
        VECTOR_DB=":memory:",
    )
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from fastapi.testclient import TestClient
    from src.serving.app import app, get_service

    catalog = {p["slug"]: p["category"] for p in get_service().products}
    with TestClient(app) as client:
        for name, category, occasion in [
            ("Blazer Uji Wisuda", "busana", "wisuda"),
            ("Syal Uji Kasual", "syal", "kasual"),
        ]:
            result = client.post("/internal/product-description", json={
                "name": name, "category": category, "occasions": [occasion], "material": "katun",
            })
            result.raise_for_status()
            data = result.json()
            sources = data["sources"]
            if not sources or any(catalog[slug] != category for slug in sources):
                raise RuntimeError("Rujukan tidak sesuai kategori")
            if name not in data["description"] or "katun" not in data["description"].lower():
                raise RuntimeError("Nama atau bahan tidak sesuai")
            print(args.engine, result.status_code, data)


if __name__ == "__main__":
    main()
