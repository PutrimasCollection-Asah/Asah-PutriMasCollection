"""REST API FastAPI untuk serving model rekomendasi content-based.

Back-end Express memanggil layanan ini lewat ``ML_API_URL``. Jika layanan ini mati
atau lambat, Express memakai salinan model yang sama (diekspor ke TypeScript)
sehingga website tetap berjalan.

Menjalankan (dari folder ``ml/``)::

    uvicorn src.serving.app:app --port 8000

Dokumentasi interaktif (Swagger UI) tersedia di ``/docs``, skema OpenAPI di
``/openapi.json``.
"""

from __future__ import annotations

import json
import os
from functools import lru_cache
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from ..assistant import register_classifier
from ..recommender.dataset import LABELS
from ..recommender.model import VERSION, ContentModel

ML = Path(__file__).resolve().parents[2]
CATALOG_PATH = ML / "data" / "processed" / "catalog.json"

Occasion = Literal["pernikahan", "wisuda", "formal", "kasual"]
Category = Literal["semua", "songket", "busana", "aksesori", "syal"]
PriceRange = Literal["hemat", "menengah", "premium"]
Trait = Literal["tenun-songket", "kombinasi-songket", "pewarna-alam", "sutra", "bordir"]
Criterion = Literal["occasion", "category", "priceRange", "trait"]


class Preferences(BaseModel):
    """Pilihan pengguna di halaman Panduan Pemilihan Kain."""

    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "examples": [{"occasion": "pernikahan", "category": "songket", "priceRange": "premium", "trait": "pewarna-alam", "limit": 3}]
        },
    )

    occasion: Occasion = Field(description="Acara (wajib cocok).")
    category: Category | None = Field(default=None, description="Kategori; menyaring hasil.")
    priceRange: PriceRange | None = Field(default=None, description="Rentang anggaran.")
    trait: Trait | None = Field(default=None, description="Ciri khas kain.")
    limit: int = Field(default=6, ge=1, le=20, description="Jumlah hasil maksimal.")


class Recommendation(BaseModel):
    slug: str
    score: int = Field(description="0–100: (1 - blend) × rasio kriteria + blend × cosine.")
    similarity: float = Field(description="Cosine kueri–produk dari model (0–1).")
    met: list[Criterion] = Field(description="Kriteria yang terpenuhi.")
    unmet: list[Criterion] = Field(description="Kriteria yang tidak terpenuhi.")
    reasons: list[str] = Field(description="Alasan kecocokan dalam bahasa Indonesia.")
    alternative: bool = Field(description="True jika kategori dilepas karena tidak ada produk yang cocok.")


class ModelInfo(BaseModel):
    version: str
    source: str
    generatedOn: str
    products: int


class RecommendResponse(BaseModel):
    items: list[Recommendation]
    total: int
    alternative: bool
    model: ModelInfo


class Similar(BaseModel):
    slug: str
    score: float = Field(description="Cosine antarproduk (0–1).")


class SimilarResponse(BaseModel):
    items: list[Similar]
    total: int
    model: ModelInfo


class ErrorResponse(BaseModel):
    status: int
    code: str
    errors: list[dict]


class Service:
    """Katalog + model yang dimuat sekali saat layanan berjalan."""

    def __init__(self, catalog: dict):
        self.catalog = catalog
        self.products: list[dict] = catalog["products"]
        self.model = ContentModel(self.products)
        self.slugs = {p["slug"] for p in self.products}
        self.info = ModelInfo(
            version=VERSION,
            source=catalog["source"],
            generatedOn=catalog["generatedOn"],
            products=len(self.products),
        )

    def reason(self, key: str, prefs: Preferences) -> str:
        """Kalimat alasan yang sama dengan backend Express (``describe`` di service.ts)."""
        if key == "occasion":
            return f"Cocok untuk {LABELS['occasion'][prefs.occasion]}"
        if key == "category":
            return f"Kategori {LABELS['category'][prefs.category]}"
        if key == "priceRange":
            return f"Harga {LABELS['priceRange'][prefs.priceRange]}"
        return f"Ciri khas: {LABELS['trait'][prefs.trait]}"

    def recommend(self, prefs: Preferences) -> RecommendResponse:
        raw = self.model.recommend(prefs.model_dump(exclude={"limit"}, exclude_none=True), limit=prefs.limit)
        items = [
            Recommendation(
                slug=r["product"]["slug"],
                score=r["score"],
                similarity=r["similarity"],
                met=r["met"],
                unmet=r["unmet"],
                reasons=[self.reason(k, prefs) for k in r["met"]],
                alternative=r["alternative"],
            )
            for r in raw
        ]
        return RecommendResponse(
            items=items,
            total=len(items),
            alternative=items[0].alternative if items else False,
            model=self.info,
        )

    def similar(self, slug: str, limit: int) -> SimilarResponse:
        if slug not in self.slugs:
            raise HTTPException(status_code=404, detail="Produk tidak ditemukan.")
        items = [Similar(slug=s, score=score) for s, score in self.model.similar(slug, k=limit)]
        return SimilarResponse(items=items, total=len(items), model=self.info)


@lru_cache(maxsize=1)
def get_service() -> Service:
    path = Path(os.environ.get("ML_CATALOG_PATH", CATALOG_PATH))
    return Service(json.loads(path.read_text(encoding="utf-8")))


app = FastAPI(
    title="PutriMas — Model Rekomendasi",
    version=VERSION,
    description=(
        "Serving model content-based hybrid (one-hot atribut + TF-IDF, cosine similarity) untuk fitur "
        "Panduan Pemilihan Kain dan Produk Serupa di website Tenun PutriMas. Dipanggil oleh back-end "
        "Express; format error sama dengan back-end: `{status, code, errors: [{message}]}`."
    ),
)

# Hanya back-end yang memanggil layanan ini; browser tidak perlu akses langsung.
_origins = [o for o in os.environ.get("ML_CORS_ORIGINS", "").split(",") if o]
if _origins:
    app.add_middleware(CORSMiddleware, allow_origins=_origins, allow_methods=["GET", "POST"])


def _error(status: int, code: str, messages: list[dict]) -> JSONResponse:
    return JSONResponse(status_code=status, content={"status": status, "code": code, "errors": messages})


@app.exception_handler(RequestValidationError)
async def _validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
    details = [
        {"message": e["msg"], "field": ".".join(str(x) for x in e["loc"][1:]) or None, "in": str(e["loc"][0])}
        for e in exc.errors()[:20]
    ]
    return _error(400, "VALIDATION_FAILED", details)


@app.exception_handler(HTTPException)
async def _http_error(_request: Request, exc: HTTPException) -> JSONResponse:
    code = {404: "NOT_FOUND"}.get(exc.status_code, "ERROR")
    return _error(exc.status_code, code, [{"message": str(exc.detail)}])


ERRORS = {400: {"model": ErrorResponse, "description": "Input tidak valid"}}

register_classifier(app, json.loads((ML / "models/assistant.json").read_text(encoding="utf8")))


@app.get("/health", tags=["status"], summary="Cek layanan dan model yang dimuat")
def health() -> dict:
    svc = get_service()
    return {"status": "ok", "model": svc.info.model_dump()}


@app.post(
    "/v1/recommendations",
    response_model=RecommendResponse,
    responses=ERRORS,
    tags=["rekomendasi"],
    summary="Panduan Pemilihan Kain",
    description="Acara wajib cocok, kategori menyaring (dilepas jika kosong), urutan memakai skor hybrid.",
)
def recommend(prefs: Preferences) -> RecommendResponse:
    return get_service().recommend(prefs)


@app.get(
    "/v1/products/{slug}/similar",
    response_model=SimilarResponse,
    responses={**ERRORS, 404: {"model": ErrorResponse, "description": "Produk tidak ditemukan"}},
    tags=["rekomendasi"],
    summary="Produk serupa (cosine antarproduk)",
)
def similar(slug: str, limit: int = Query(default=4, ge=1, le=15)) -> SimilarResponse:
    return get_service().similar(slug, limit)

# Fitur ini hanya diaktifkan oleh Compose lokal yang terikat ke loopback.
if os.getenv("LOCAL_WRITER") == "1":
    from .writer import register
    register(app, get_service)
