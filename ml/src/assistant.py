"""Inferensi TF-IDF dan regresi logistik tanpa dependensi scikit-learn saat serving."""
from collections import Counter
import math
import re


def features(text, model):
    words = re.findall("[a-z0-9]+", text.lower())
    terms = words + [a + " " + b for a, b in zip(words, words[1:])]
    return sorted(model["terms"][t][0] for t in terms if t in model["terms"])


def predict(indices, model):
    if not indices:
        return None
    idf = {i: weight for i, weight in model["terms"].values()}
    vector = {i: count * idf[i] for i, count in Counter(indices).items()}
    norm = math.hypot(*vector.values())
    scores = [
        bias + sum(value / norm * weights[i] for i, value in vector.items())
        for bias, weights in zip(model["bias"], model["weights"])
    ]
    label = int(scores[0] > 0) if len(scores) == 1 else scores.index(max(scores))
    return model["labels"][label]


def register_classifier(app, models):
    from fastapi import HTTPException
    from pydantic import BaseModel, ConfigDict, Field, StrictInt

    class Input(BaseModel):
        model_config = ConfigDict(extra="forbid")
        version: str = Field(pattern="^[a-f0-9]{16}$")
        intent: list[StrictInt] = Field(max_length=200)
        sentiment: list[StrictInt] = Field(max_length=200)

    @app.post("/internal/assistant", tags=["Tanya PutriMas"],
              summary="Klasifikasi empat intent dan dua kelas sentimen dari indeks fitur",
              openapi_extra={"requestBody": {"content": {"application/json": {"example": {
                  "version": models["version"],
                  "intent": features("produk salah kirim", models["intent"]),
                  "sentiment": features("produk salah kirim", models["sentiment"]),
              }}}}})
    async def classify(payload: Input):
        if payload.version != models["version"]:
            raise HTTPException(409, "Versi kosakata berbeda.")
        result = {"version": models["version"]}
        for task in ("intent", "sentiment"):
            indices = getattr(payload, task)
            if any(not 0 <= i < len(models[task]["terms"]) for i in indices):
                raise HTTPException(400, "Indeks fitur tidak dikenal.")
            result[task] = predict(indices, models[task])
        return result
