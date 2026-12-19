"""REST API FastAPI (versi ringan) untuk Cloudflare Python Workers.

Endpoint dan format respons sama dengan ml/src/serving/app.py. Model dimuat dari
model_data.py (dibuat oleh make_worker_data.py), tanpa pandas/scikit-learn.
"""

from typing import Literal

from workers import asgi
from fastapi import FastAPI, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
from starlette.exceptions import HTTPException

from lite_model import LiteModel
from model_data import MODEL, PRODUCTS
from assistant_runtime import MODELS, register_classifier

Occasion = Literal["pernikahan", "wisuda", "formal", "kasual"]
Category = Literal["semua", "songket", "busana", "aksesori", "syal"]
PriceRange = Literal["hemat", "menengah", "premium"]
Trait = Literal["tenun-songket", "kombinasi-songket", "pewarna-alam", "sutra", "bordir"]
Criterion = Literal["occasion", "category", "priceRange", "trait"]

MODEL_OBJ = LiteModel(MODEL, PRODUCTS)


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
    met: list[Criterion]
    unmet: list[Criterion]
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


INFO = ModelInfo(
    version=MODEL["version"],
    source=MODEL["source"],
    generatedOn=MODEL["generatedOn"],
    products=len(MODEL["slugs"]),
)


def _reason(key: str, prefs: Preferences) -> str:
    labels = MODEL["labels"]
    if key == "occasion":
        return f"Cocok untuk {labels['occasion'][prefs.occasion]}"
    if key == "category":
        return f"Kategori {labels['category'][prefs.category]}"
    if key == "priceRange":
        return f"Harga {labels['priceRange'][prefs.priceRange]}"
    return f"Ciri khas: {labels['trait'][prefs.trait]}"


app = FastAPI(
    docs_url=None, redoc_url=None, openapi_url=None,
    title="PutriMas — Model Rekomendasi",
    version=MODEL["version"],
    description=(
        "Serving model content-based hybrid (one-hot atribut + TF-IDF, cosine similarity) untuk fitur "
        "Panduan Pemilihan Kain dan Produk Serupa di website Tenun PutriMas. Format error sama dengan "
        "back-end Express: `{status, code, errors: [{message}]}`."
    ),
)


def _error(status: int, code: str, messages: list) -> JSONResponse:
    return JSONResponse(status_code=status, content={"status": status, "code": code, "errors": messages})


@app.exception_handler(RequestValidationError)
async def _validation_error(_request: Request, exc: RequestValidationError):
    details = [
        {"message": e["msg"], "field": ".".join(str(x) for x in e["loc"][1:]) or None, "in": str(e["loc"][0])}
        for e in exc.errors()[:20]
    ]
    return _error(400, "VALIDATION_FAILED", details)


@app.exception_handler(HTTPException)
async def _http_error(_request: Request, exc: HTTPException):
    code = {404: "NOT_FOUND"}.get(exc.status_code, "ERROR")
    return _error(exc.status_code, code, [{"message": str(exc.detail)}])


ERRORS = {400: {"model": ErrorResponse, "description": "Input tidak valid"}}


@app.get("/health", tags=["status"], summary="Cek layanan dan model yang dimuat")
async def health():
    return {"status": "ok", "model": INFO.model_dump()}


@app.post(
    "/v1/recommendations",
    response_model=RecommendResponse,
    responses=ERRORS,
    tags=["rekomendasi"],
    summary="Panduan Pemilihan Kain",
    description="Acara wajib cocok, kategori menyaring (dilepas jika kosong), urutan memakai skor hybrid.",
)
async def recommend(prefs: Preferences):
    raw = MODEL_OBJ.recommend(prefs.model_dump(exclude={"limit"}, exclude_none=True), limit=prefs.limit)
    items = [
        Recommendation(
            slug=r["product"]["slug"],
            score=r["score"],
            similarity=r["similarity"],
            met=r["met"],
            unmet=r["unmet"],
            reasons=[_reason(k, prefs) for k in r["met"]],
            alternative=r["alternative"],
        )
        for r in raw
    ]
    return RecommendResponse(
        items=items,
        total=len(items),
        alternative=items[0].alternative if items else False,
        model=INFO,
    )


@app.get(
    "/v1/products/{slug}/similar",
    response_model=SimilarResponse,
    responses={**ERRORS, 404: {"model": ErrorResponse, "description": "Produk tidak ditemukan"}},
    tags=["rekomendasi"],
    summary="Produk serupa (cosine antarproduk)",
)
async def similar(slug: str, limit: int = Query(default=4, ge=1, le=15)):
    if slug not in MODEL_OBJ.index:
        raise HTTPException(status_code=404, detail="Produk tidak ditemukan.")
    items = [Similar(slug=s, score=score) for s, score in MODEL_OBJ.similar(slug, k=limit)]
    return SimilarResponse(items=items, total=len(items), model=INFO)


register_classifier(app, MODELS)
Default = asgi.entrypoint(app)
