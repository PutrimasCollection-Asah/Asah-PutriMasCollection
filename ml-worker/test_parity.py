"""Membandingkan LiteModel dengan keluaran Python asli (model_parity.json).

    uv run python ml-worker/test_parity.py
Atau beri jalur lain:  ... test_parity.py path/ke/model_parity.json
"""

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "src"))

from lite_model import LiteModel  # noqa: E402
from model_data import MODEL, PRODUCTS  # noqa: E402

path = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent / "backend" / "test" / "fixtures" / "model_parity.json"
ref = json.loads(path.read_text(encoding="utf-8"))
model = LiteModel(MODEL, PRODUCTS)
bad = 0

for case in ref["recommend"]:
    got = model.recommend(case["prefs"])
    want = case["items"]
    ok = len(got) == len(want) and all(
        g["product"]["slug"] == w["slug"]
        and g["score"] == w["score"]
        and abs(g["raw"] - w["raw"]) < 1e-9
        and g["met"] == w["met"]
        and g["unmet"] == w["unmet"]
        and g["alternative"] == w["alternative"]
        for g, w in zip(got, want)
    )
    if not ok:
        bad += 1
        if bad <= 5:
            print("BEDA:", case["prefs"])

for slug, want in ref["similar"].items():
    got = model.similar(slug, 4)
    if [s for s, _ in got] != [s for s, _ in want] or any(abs(a[1] - b[1]) > 1e-9 for a, b in zip(got, want)):
        bad += 1
        print("BEDA similar:", slug)

total = len(ref["recommend"]) + len(ref["similar"])
print(f"{total - bad}/{total} sama" + ("  LULUS" if bad == 0 else "  GAGAL"))
sys.exit(1 if bad else 0)
