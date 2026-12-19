"""Dasbor Pemantau Bisnis — PutriMas Collection (Streamlit).

Menampilkan indikator bisnis katalog UMKM, analisis celah acara × kategori & anggaran,
kualitas kelengkapan data produk, serta hasil evaluasi model rekomendasi AI.

Jalankan dari folder ml/:
    streamlit run dashboard/app.py
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pandas as pd
import plotly.express as px
import streamlit as st

DASHBOARD_DIR = Path(__file__).resolve().parent
ML_ROOT = DASHBOARD_DIR.parent
for p in (str(DASHBOARD_DIR), str(ML_ROOT)):
    if p not in sys.path:
        sys.path.insert(0, p)

from loader import (  # noqa: E402
    compute_kpis,
    load_from_api,
    load_from_uploaded_file,
    load_metrics,
    load_primary_products,
)
from src.recommender.dataset import LABELS  # noqa: E402

st.set_page_config(
    page_title="Dasbor Bisnis — Tenun PutriMas",
    page_icon="🧶",
    layout="wide",
    initial_sidebar_state="expanded",
)

BRAND_MAROON = "#7B1E2B"
BRAND_GOLD = "#C59B40"
BRAND_SCALE = ["#FBF6EE", "#EED6A3", "#D89D53", "#A64B3C", "#7B1E2B"]
BROWSER = sys.platform == "emscripten"


def fmt_rp(value: int | float) -> str:
    return f"Rp{int(round(value)):,}".replace(",", ".")


# ── Sidebar: Sumber Data & Filter ─────────────────────────────────────────────
st.sidebar.title("🧶 Tenun PutriMas")
st.sidebar.caption("Dasbor Pemantau Bisnis UMKM · Tim A26-CS198")

st.sidebar.subheader("1. Sumber Data")
source_mode = st.sidebar.radio(
    "Pilih sumber data",
    options=[
        "Data Primer UMKM (Bawaan)",
        "Upload File (.xlsx / .csv)",
        "Live API Backend (/api/v1/catalog)",
    ],
    index=2 if BROWSER or os.getenv("CATALOG_API_URL") else 0,
)

products: list[dict] = []
source_caption = ""

if source_mode == "Data Primer UMKM (Bawaan)":
    products = load_primary_products()
    source_caption = "Sumber: Data primer asli UMKM (`database_putrimas_preview.xlsx` + `produk_tambahan_katalog_pdf.csv`, 22 produk). Sheet dummy tidak digunakan."
elif source_mode == "Upload File (.xlsx / .csv)":
    if BROWSER:
        st.sidebar.caption("Berkas diproses di browser untuk analisis saja. Katalog toko tidak berubah.")
    st.sidebar.caption("Gunakan sheet produk dengan kolom nama_produk dan harga_rp. Maksimal 500 baris, 5 MB.")
    uploaded = st.sidebar.file_uploader(
        "Unggah workbook (.xlsx) atau CSV katalog",
        type=["xlsx", "csv"],
        max_upload_size=5,
        help="Gunakan format kolom yang sama dengan sheet `produk` (minimal `nama_produk` dan `harga_rp`).",
    )
    if uploaded is not None:
        try:
            products = load_from_uploaded_file(uploaded.name, uploaded.getvalue())
            source_caption = f"Berkas unggahan · {len(products)} produk aktif dengan harga positif."
        except Exception as exc:
            st.error(str(exc) if isinstance(exc, ValueError) and str(exc).startswith(
                ("File harus", "Berkas", "Nama produk", "Tidak ada", "Isi workbook", "Analisis", "Teks per", "Ada kolom")
            ) else "Berkas tidak dapat dibaca. Periksa format, nama kolom dan nilai angka.")
            st.stop()
    else:
        st.info("Pilih berkas Excel atau CSV di panel sumber data untuk memulai analisis.")
        st.stop()
else:
    api_url = os.getenv("CATALOG_API_URL") or "http://127.0.0.1:3000/v1/catalog"
    if BROWSER:
        st.sidebar.caption("Muat ulang halaman untuk mengambil katalog terbaru dari website.")
    else:
        st.sidebar.button("Muat Ulang dari API", width="stretch")
    try:
        products = load_from_api(api_url, timeout=15)
        source_caption = f"Sumber: Katalog website ({len(products)} produk)."
    except Exception:
        if BROWSER:
            st.error("Katalog website belum tersedia. Muat ulang halaman atau pilih sumber data lain.")
            st.stop()
        st.sidebar.warning("Katalog website tidak dapat dimuat. Menampilkan data primer bawaan.")
        products = load_primary_products()
        source_caption = "Data primer UMKM bawaan. Stok terbaru tidak tersedia."

st.sidebar.divider()
st.sidebar.subheader("2. Filter Analisis")

cat_options = list(LABELS["category"].keys())
occ_options = list(LABELS["occasion"].keys())
price_options = list(LABELS["priceRange"].keys())
trait_options = list(LABELS["trait"].keys())

selected_cats = st.sidebar.multiselect(
    "Kategori Produk",
    options=cat_options,
    default=cat_options,
    format_func=lambda k: LABELS["category"][k],
)
selected_occs = st.sidebar.multiselect(
    "Acara",
    options=occ_options,
    default=occ_options,
    format_func=lambda k: LABELS["occasion"][k],
)
selected_prices = st.sidebar.multiselect(
    "Rentang Anggaran",
    options=price_options,
    default=price_options,
    format_func=lambda k: LABELS["priceRange"][k],
)
selected_traits = st.sidebar.multiselect(
    "Ciri Khas (opsional)",
    options=trait_options,
    default=[],
    format_func=lambda k: LABELS["trait"][k],
)

all_prices = [p["price"] for p in products] or [0, 7_000_000]
min_p, max_p = min(all_prices), max(all_prices)
if min_p < max_p:
    price_bounds = st.sidebar.slider(
        "Batas Harga (Rp)",
        min_value=min_p,
        max_value=max_p,
        value=(min_p, max_p),
        step=25_000,
    )
else:
    price_bounds = (min_p, max_p)


def matches_filter(p: dict) -> bool:
    if selected_cats and p["category"] not in selected_cats:
        return False
    if selected_occs and not (set(p["occasions"]) & set(selected_occs)):
        return False
    if selected_prices and p["priceRange"] not in selected_prices:
        return False
    if selected_traits and not (set(p["traits"]) & set(selected_traits)):
        return False
    if not (price_bounds[0] <= p["price"] <= price_bounds[1]):
        return False
    return True


filtered = [p for p in products if matches_filter(p)]

# ── Header & KPI ──────────────────────────────────────────────────────────────
st.title("Dasbor Pemantau Bisnis — PutriMas Collection")
st.caption(source_caption)
if BROWSER:
    st.caption("Buka panel kiri untuk mengunggah Excel atau CSV dan mengatur filter.")

kpis = compute_kpis(filtered)
col1, col2, col3, col4 = st.columns(4)
col1.metric("Produk Terpilih", f"{kpis['total']} / {len(products)}")
col2.metric("Median Harga", fmt_rp(kpis["median_price"]))
col3.metric(
    "Celah Acara × Kategori",
    f"{kpis['gap_count']} / 16",
    help="Jumlah kombinasi acara dan kategori yang belum memiliki produk (nilai 0).",
)
if kpis["low_stock_count"] is not None:
    col4.metric("Stok Menipis (≤ 1)", f"{kpis['low_stock_count']} produk")
else:
    col4.metric("Kelengkapan Atribut", f"{kpis['completeness_pct']}%")

if not filtered:
    st.warning("Tidak ada produk yang cocok dengan kombinasi filter saat ini. Longgarkan filter di sidebar.")
    st.stop()

df = pd.DataFrame(filtered)
occ_df = df.explode("occasions", ignore_index=True)

# ── Tabs Visualisasi ──────────────────────────────────────────────────────────
tab_gap, tab_quality, tab_eval, tab_table, tab_review = st.tabs(
    [
        "📊 Celah Katalog & Strategi",
        "🔍 Harga & Kelengkapan Data",
        "🤖 Evaluasi Model AI",
        "📋 Tabel Katalog",
        "Uji Asisten & Validasi",
    ]
)

with tab_gap:
    c1, c2 = st.columns(2)

    with c1:
        st.subheader("Matriks Acara × Kategori")
        ct_cat = pd.crosstab(occ_df["occasions"], occ_df["category"]).reindex(
            index=occ_options, columns=cat_options, fill_value=0
        )
        ct_cat.index = [LABELS["occasion"][i] for i in ct_cat.index]
        ct_cat.columns = [LABELS["category"][c] for c in ct_cat.columns]
        fig_cat = px.imshow(
            ct_cat,
            text_auto=True,
            color_continuous_scale=BRAND_SCALE,
            aspect="auto",
            labels={"x": "Kategori", "y": "Acara", "color": "Jumlah Produk"},
        )
        fig_cat.update_layout(margin=dict(l=10, r=10, t=20, b=10), coloraxis_showscale=False)
        st.plotly_chart(fig_cat, width="stretch")

    with c2:
        st.subheader("Matriks Acara × Rentang Anggaran")
        ct_price = pd.crosstab(occ_df["occasions"], occ_df["priceRange"]).reindex(
            index=occ_options, columns=price_options, fill_value=0
        )
        ct_price.index = [LABELS["occasion"][i] for i in ct_price.index]
        ct_price.columns = [LABELS["priceRange"][c] for c in ct_price.columns]
        fig_price = px.imshow(
            ct_price,
            text_auto=True,
            color_continuous_scale=BRAND_SCALE,
            aspect="auto",
            labels={"x": "Rentang Anggaran", "y": "Acara", "color": "Jumlah Produk"},
        )
        fig_price.update_layout(margin=dict(l=10, r=10, t=20, b=10), coloraxis_showscale=False)
        st.plotly_chart(fig_price, width="stretch")

    st.subheader("Rekomendasi Bisnis dari Data")
    for occasion, counts in ct_cat.iterrows():
        missing = counts.index[counts == 0].tolist()
        if missing:
            st.write(f"Untuk {occasion}, pertimbangkan menambah pilihan {', '.join(missing)}.")
    st.caption("Celah dihitung dari hasil filter. Periksa seluruh katalog sebelum mengambil keputusan.")

with tab_quality:
    c1, c2 = st.columns(2)

    with c1:
        st.subheader("Sebaran Harga per Kategori")
        df_plot = df.copy()
        df_plot["Kategori"] = df_plot["category"].map(LABELS["category"])
        fig_box = px.box(
            df_plot,
            x="Kategori",
            y="price",
            points="all",
            hover_data=["name", "code"],
            color_discrete_sequence=[BRAND_MAROON],
            labels={"price": "Harga (Rp)", "Kategori": "Kategori"},
        )
        fig_box.update_layout(margin=dict(l=10, r=10, t=20, b=10))
        st.plotly_chart(fig_box, width="stretch")

    with c2:
        st.subheader("Kelengkapan Informasi Produk")
        attr_labels = {
            "description": "Deskripsi",
            "technique": "Teknik Pembuatan",
            "motif": "Motif",
            "material": "Bahan",
            "size": "Ukuran",
        }
        comp_rows = [
            {
                "Atribut": label,
                "Terisi (%)": round(float(df[col].notna().mean() * 100), 1),
                "Kosong": int(df[col].isna().sum()),
            }
            for col, label in attr_labels.items()
        ]
        comp_df = pd.DataFrame(comp_rows)
        fig_comp = px.bar(
            comp_df,
            x="Terisi (%)",
            y="Atribut",
            orientation="h",
            text="Terisi (%)",
            hover_data=["Kosong"],
            color_discrete_sequence=[BRAND_GOLD],
            range_x=[0, 105],
        )
        fig_comp.update_layout(margin=dict(l=10, r=10, t=20, b=10))
        st.plotly_chart(fig_comp, width="stretch")

    st.subheader("Daftar Produk yang Perlu Dilengkapi Atributnya")
    missing_mask = df[["material", "size", "technique", "motif"]].isna().any(axis=1)
    incomplete = df.loc[missing_mask, ["code", "name", "categoryName", "material", "size", "technique", "motif"]].copy()
    incomplete = incomplete.fillna("— (kosong)")
    incomplete.columns = ["Kode", "Nama Produk", "Kategori", "Bahan", "Ukuran", "Teknik", "Motif"]
    st.dataframe(incomplete, width="stretch", hide_index=True)

with tab_eval:
    from src.recommender.monitor import compare

    st.subheader("Perubahan katalog dan rekomendasi")
    st.caption("Seluruh sumber terpilih dibandingkan dengan 22 produk awal, sebelum filter. "
               "Pilih Live API untuk memeriksa katalog website.")
    if st.button("Hitung ulang perubahan model"):
        st.session_state.pop("last_comparison", None)
    previous = st.session_state.get("last_comparison")
    if previous is None or previous[0] != products:
        with st.spinner("Menghitung peringkat dan F1@3 pada seluruh skenario…"):
            drift = compare(load_primary_products(), products)
        st.session_state["last_comparison"] = (products, drift)
    else:
        drift = previous[1]
    a, b, c = st.columns(3)
    a.metric("Produk baru / hilang", f"{drift['added']} / {drift['removed']}")
    b.metric("Atribut berubah", drift["changed"])
    c.metric("Urutan 3 teratas berubah", f"{drift['rank_changed']} dari {drift['cases']}")
    with st.expander("Seberapa besar pergeseran data dan skenario mana yang berubah?"):
        a, b, c = st.columns(3)
        a.metric("Pergeseran kategori", f"{drift['category_shift']:.1%}")
        b.metric("Pergeseran rentang harga", f"{drift['price_shift']:.1%}")
        c.metric("Produk berlabel yang hilang", drift["missing_labels"])
        st.caption("Jarak variasi total membandingkan proporsi produk. 0% berarti proporsi sama, "
                   "100% berarti tidak ada kelompok yang sama. Harga dibandingkan per segmen.")
        if drift["changes"]:
            st.dataframe(pd.DataFrame(drift["changes"]), hide_index=True, width="stretch")
        else:
            st.info("Urutan tiga teratas tetap sama di semua skenario.")
        if drift["missing_labels"] or drift["added"]:
            st.warning("Periksa produk baru atau hilang bersama pemilik. Nilai F1 memakai label lama.")
        if drift["model_changes"]:
            st.warning("Urutan pada data tetap ikut berubah. Periksa versi, fitur, dan bobot sebelum rilis model.")
    if drift["model_changes"] is None:
        st.warning("Data acuan atau label berubah. Perbandingan versi model ditangguhkan.")
    else:
        st.caption(f"Pada data acuan tetap, {drift['model_changes']} urutan berubah "
                   f"antara {drift['reference_version']} dan {drift['version']}.")
    if drift["model_changes"] or drift["added"] or drift["removed"] or drift["changed"] or drift["rank_changed"]:
        st.warning("Periksa data dan perbarui label relevansi sebelum memutuskan pelatihan ulang.")
    st.caption(f"F1@3 dengan label awal {drift['baseline_f1']} → {drift['current_f1']}. "
               "Produk baru belum memiliki label. Perubahan peringkat bukan bukti penurunan kualitas.")
    st.caption("F1 dihitung per skenario dengan tiga slot. Precision lama membagi dengan jumlah "
               "label relevan jika jumlahnya kurang dari tiga. Tabel berikut memakai data awal.")
    metrics = load_metrics()
    if not metrics:
        st.info("File evaluasi `ml/data/eval/metrics.json` belum tersedia. Jalankan `python -m src.recommender.evaluate`.")
    else:
        st.subheader("A. Evaluasi Data Uji Skenario Relevansi (24 Skenario Terpisah)")
        rel = metrics.get("relevansi_label_umkm")
        if isinstance(rel, dict):
            rel_df = pd.DataFrame(rel).T.reset_index().rename(columns={"index": "Konfigurasi"})
            st.dataframe(rel_df, width="stretch", hide_index=True)

        c1, c2 = st.columns(2)
        with c1:
            st.subheader("B. Panduan Pemilihan Kain (576 Kombinasi)")
            guide_df = pd.DataFrame(metrics["panduan"]).T.reset_index().rename(columns={"index": "Konfigurasi"})
            fig_tie = px.bar(
                guide_df,
                x="Konfigurasi",
                y="rasio_seri@3",
                text="rasio_seri@3",
                color_discrete_sequence=[BRAND_MAROON],
                labels={"rasio_seri@3": "Rasio Skor Seri di Top-3 (lebih rendah lebih baik)"},
            )
            fig_tie.update_layout(margin=dict(l=10, r=10, t=20, b=10))
            st.plotly_chart(fig_tie, width="stretch")

        with c2:
            st.subheader("C. Produk Serupa (Leave-One-Out, 22 Produk)")
            sim_df = pd.DataFrame(metrics["produk_serupa"]).T.reset_index().rename(columns={"index": "Konfigurasi"})
            st.dataframe(sim_df, width="stretch", hide_index=True)

with tab_review:
    from assistant_review import render_review
    render_review(load_primary_products())

with tab_table:
    st.subheader(f"Daftar Produk Terfilter ({len(filtered)} produk)")
    display_df = df[["code", "name", "categoryName", "price", "priceRange", "occasions", "traits", "size"]].copy()
    display_df["price"] = display_df["price"].map(fmt_rp)
    display_df["priceRange"] = display_df["priceRange"].map(LABELS["priceRange"])
    display_df["occasions"] = display_df["occasions"].map(lambda xs: ", ".join(LABELS["occasion"][x] for x in xs))
    display_df["traits"] = display_df["traits"].map(lambda xs: ", ".join(LABELS["trait"][x] for x in xs))
    display_df["size"] = display_df["size"].fillna("—")
    display_df.columns = ["Kode", "Nama Produk", "Kategori", "Harga", "Segmen", "Acara", "Ciri Khas", "Ukuran"]
    st.dataframe(display_df, width="stretch", hide_index=True)

    # Cegah nilai dari unggahan dibaca sebagai rumus saat ekspor dibuka di Excel.
    csv_bytes = display_df.map(
        lambda v: "'" + v if isinstance(v, str) and v.lstrip().startswith(("=", "+", "-", "@")) else v
    ).to_csv(index=False).encode("utf-8-sig")
    st.download_button(
        "Unduh Data Terfilter (CSV)",
        data=csv_bytes,
        file_name="katalog_putrimas_terfilter.csv",
        mime="text/csv",
    )
