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
    TEMPLATE_COLUMNS,
    build_template,
    compute_kpis,
    load_from_api,
    load_from_uploaded_file,
    load_metrics,
    load_primary_products,
)
from src.recommender.dataset import LABELS  # noqa: E402

st.set_page_config(
    page_title="Dasbor Bisnis · Tenun PutriMas",
    layout="wide",
    initial_sidebar_state="expanded",
)

# Warna mengikuti website (terakota dan krem), bukan warna bawaan Streamlit.
BRAND = "#9A4416"
BRAND_SOFT = "#C98A5E"
INK = "#1F1B18"
MUTED = "#6B5A52"
BRAND_SCALE = ["#FFF8F5", "#F6DCCB", "#DDA27C", "#B9663A", "#7E3410"]
BROWSER = sys.platform == "emscripten"
FONT = '"Plus Jakarta Sans", system-ui, sans-serif'

st.markdown(
    """
<style>
@import url("https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap");
.stApp, .stApp p, .stApp li, .stApp label, .stApp input, .stApp button p, .stApp h2, .stApp h3 {
  font-family: "Plus Jakarta Sans", system-ui, sans-serif;
}
.stApp h1, .stApp h1 * { font-family: "Fraunces", Georgia, serif !important; font-weight: 600 !important; letter-spacing: -0.01em; }
.block-container { padding-top: 2.25rem; max-width: 1200px; }
[data-testid="stMetric"] { background: #FFFFFF; border: 1px solid #EADBD2; border-radius: 12px; padding: 14px 16px; }
[data-testid="stMetricLabel"] p { color: #6B5A52; font-size: 0.82rem; }
[data-testid="stMetricValue"] { font-size: 1.6rem; font-weight: 600; }
[data-testid="stSidebar"] h2 { font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.08em; color: #6B5A52; }
h3 { font-size: 1.12rem !important; font-weight: 600 !important; padding-top: 0.75rem !important; }
.stTabs [data-baseweb="tab"] { font-weight: 600; }
/* Tag filter: krem lembut, bukan blok gelap (selector lama baseweb + yang baru Streamlit 1.5x). */
[data-baseweb="tag"], [data-tag] { background: #F6DCCB !important; color: #7E3410 !important; border-radius: 999px !important; }
[data-baseweb="tag"] *, [data-tag] * { color: #7E3410 !important; fill: #7E3410 !important; }
.pm-eyebrow { color: #9A4416; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; margin: 0; }
.pm-steps { margin: 0.25rem 0 0; padding-left: 1.2rem; line-height: 1.8; }
</style>
""",
    unsafe_allow_html=True,
)


def fmt_rp(value: int | float) -> str:
    return f"Rp{int(round(value)):,}".replace(",", ".")


def style_chart(fig):
    """Grafik menyatu dengan latar dasbor: transparan, font sama, garis tipis."""
    fig.update_layout(
        margin=dict(l=8, r=8, t=12, b=8),
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor="rgba(0,0,0,0)",
        font=dict(family=FONT, color=INK, size=13),
        hoverlabel=dict(font_family=FONT),
    )
    fig.update_xaxes(gridcolor="#EFE4DD", zerolinecolor="#EFE4DD", title_font_color=MUTED)
    fig.update_yaxes(gridcolor="#EFE4DD", zerolinecolor="#EFE4DD", title_font_color=MUTED)
    return fig


SOURCE_WEB = "Katalog website"
SOURCE_UPLOAD = "Unggah Excel atau CSV"
SOURCE_SAMPLE = "Data awal UMKM (22 produk)"


# ── Sidebar: Sumber Data & Filter ─────────────────────────────────────────────
st.sidebar.markdown("**Tenun PutriMas**  \nDasbor bisnis")

st.sidebar.header("Data")
source_mode = st.sidebar.radio(
    "Data yang dianalisis",
    options=[SOURCE_WEB, SOURCE_UPLOAD, SOURCE_SAMPLE],
    index=0 if BROWSER or os.getenv("CATALOG_API_URL") else 2,
    help="Katalog website memakai produk yang sedang tayang. Unggahan hanya untuk analisis dan tidak mengubah toko.",
)
template_bytes = build_template()

products: list[dict] = []
source_caption = ""



def upload_guide() -> None:
    """Panduan singkat untuk pemilik yang belum pernah melihat format berkasnya."""
    st.markdown('<p class="pm-eyebrow">Unggah data produk</p>', unsafe_allow_html=True)
    st.title("Analisis dari berkas Excel Anda")
    st.markdown(
        """
<ol class="pm-steps">
<li>Unduh template di bawah, lalu buka dengan Excel atau Google Sheets.</li>
<li>Isi satu produk per baris di lembar <b>produk</b>. Kolom <b>nama_produk</b> dan <b>harga_rp</b> wajib diisi, kolom lain boleh kosong.</li>
<li>Hapus tiga baris contoh, simpan, lalu unggah lewat panel kiri.</li>
</ol>
""",
        unsafe_allow_html=True,
    )
    st.download_button(
        "Unduh template Excel",
        data=template_bytes,
        file_name="template_produk_putrimas.xlsx",
        mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        type="primary",
    )
    st.caption("Berkas hanya dibaca untuk analisis di halaman ini. Katalog di website tidak berubah.")
    st.subheader("Isi tiap kolom")
    st.dataframe(
        pd.DataFrame(
            [
                {"Kolom": name, "Wajib": "Ya" if required else "Tidak", "Cara mengisi": note, "Contoh": str(example)}
                for name, required, note, example in TEMPLATE_COLUMNS
            ]
        ),
        hide_index=True,
        width="stretch",
    )


if source_mode == SOURCE_SAMPLE:
    products = load_primary_products()
    source_caption = "Data awal dari pemilik UMKM: 22 produk dari workbook dan katalog PDF."
elif source_mode == SOURCE_UPLOAD:
    uploaded = st.sidebar.file_uploader(
        "Pilih berkas .xlsx atau .csv",
        type=["xlsx", "csv"],
        max_upload_size=5,
        help="Maksimal 500 produk dan 5 MB. Ikuti kolom pada template.",
    )
    st.sidebar.download_button(
        "Unduh template Excel",
        data=template_bytes,
        file_name="template_produk_putrimas.xlsx",
        mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        width="stretch",
    )
    if uploaded is not None:
        try:
            products = load_from_uploaded_file(uploaded.name, uploaded.getvalue())
            source_caption = f"Berkas {uploaded.name}: {len(products)} produk aktif."
        except Exception as exc:
            st.error(str(exc) if isinstance(exc, ValueError) and str(exc).startswith(
                ("File harus", "Berkas", "Nama produk", "Tidak ada", "Isi workbook", "Analisis", "Teks per", "Ada kolom")
            ) else "Berkas tidak dapat dibaca. Pastikan memakai template dan harga berupa angka.")
            upload_guide()
            st.stop()
    else:
        upload_guide()
        st.stop()
else:
    api_url = os.getenv("CATALOG_API_URL") or "http://127.0.0.1:3000/v1/catalog"
    if BROWSER:
        st.sidebar.caption("Muat ulang halaman untuk mengambil katalog terbaru dari website.")
    else:
        st.sidebar.button("Muat ulang katalog", width="stretch")
    try:
        products = load_from_api(api_url, timeout=15)
        source_caption = f"Katalog website: {len(products)} produk yang sedang tayang."
    except Exception:
        if BROWSER:
            st.error("Katalog website belum tersedia. Muat ulang halaman atau pilih sumber data lain.")
            st.stop()
        st.sidebar.warning("Katalog website tidak dapat dimuat. Menampilkan data awal UMKM.")
        products = load_primary_products()
        source_caption = "Data awal UMKM. Stok terbaru tidak tersedia."

st.sidebar.header("Filter")

cat_options = list(LABELS["category"].keys())
occ_options = list(LABELS["occasion"].keys())
price_options = list(LABELS["priceRange"].keys())
trait_options = list(LABELS["trait"].keys())

selected_cats = st.sidebar.multiselect(
    "Kategori",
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
    "Rentang harga",
    options=price_options,
    default=price_options,
    format_func=lambda k: LABELS["priceRange"][k],
)
selected_traits = st.sidebar.multiselect(
    "Ciri khas (opsional)",
    options=trait_options,
    default=[],
    format_func=lambda k: LABELS["trait"][k],
)

all_prices = [p["price"] for p in products] or [0, 7_000_000]
min_p, max_p = min(all_prices), max(all_prices)
if min_p < max_p:
    price_bounds = st.sidebar.slider(
        "Batas harga (Rp)",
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
st.markdown('<p class="pm-eyebrow">Tenun PutriMas</p>', unsafe_allow_html=True)
st.title("Dasbor bisnis")
st.caption(source_caption + " Ubah data dan filter di panel kiri.")

kpis = compute_kpis(filtered)
col1, col2, col3, col4 = st.columns(4)
col1.metric("Produk dianalisis", f"{kpis['total']} dari {len(products)}")
col2.metric("Harga tengah", fmt_rp(kpis["median_price"]), help="Median: separuh produk lebih murah dari angka ini.")
col3.metric(
    "Kombinasi kosong",
    f"{kpis['gap_count']} dari 16",
    help="Pasangan acara dan kategori yang belum punya produk sama sekali.",
)
if kpis["low_stock_count"] is not None:
    col4.metric("Stok hampir habis", f"{kpis['low_stock_count']} produk", help="Produk dengan stok 1 atau 0.")
else:
    col4.metric("Data produk lengkap", f"{kpis['completeness_pct']}%",
                help="Rata-rata kolom bahan, ukuran, motif, teknik, dan deskripsi yang terisi.")

if not filtered:
    st.warning("Tidak ada produk yang cocok dengan filter ini. Kurangi filter di panel kiri.")
    st.stop()

df = pd.DataFrame(filtered)
occ_df = df.explode("occasions", ignore_index=True)

# ── Tabs Visualisasi ──────────────────────────────────────────────────────────
tab_gap, tab_quality, tab_table, tab_eval, tab_review = st.tabs(
    [
        "Peluang produk",
        "Harga dan kelengkapan",
        "Daftar produk",
        "Kualitas rekomendasi",
        "Uji asisten",
    ]
)

with tab_gap:
    c1, c2 = st.columns(2)

    with c1:
        st.subheader("Produk per acara dan kategori")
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
            labels={"x": "Kategori", "y": "Acara", "color": "Jumlah produk"},
        )
        style_chart(fig_cat).update_layout(coloraxis_showscale=False)
        st.plotly_chart(fig_cat, width="stretch")

    with c2:
        st.subheader("Produk per acara dan rentang harga")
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
            labels={"x": "Rentang harga", "y": "Acara", "color": "Jumlah produk"},
        )
        style_chart(fig_price).update_layout(coloraxis_showscale=False)
        st.plotly_chart(fig_price, width="stretch")

    st.subheader("Yang bisa ditambah")
    ideas = [
        f"- **{occasion}**: belum ada {', '.join(m.lower() for m in missing)}."
        for occasion, counts in ct_cat.iterrows()
        if (missing := counts.index[counts == 0].tolist())
    ]
    st.markdown("\n".join(ideas) if ideas else "Setiap acara sudah punya produk di semua kategori.")
    st.caption("Angka 0 pada tabel berarti belum ada produk. Dihitung dari produk yang lolos filter.")

with tab_quality:
    c1, c2 = st.columns(2)

    with c1:
        st.subheader("Sebaran harga per kategori")
        df_plot = df.copy()
        df_plot["Kategori"] = df_plot["category"].map(LABELS["category"])
        fig_box = px.box(
            df_plot,
            x="Kategori",
            y="price",
            points="all",
            hover_data=["name", "code"],
            color_discrete_sequence=[BRAND],
            labels={"price": "Harga (Rp)", "Kategori": "Kategori"},
        )
        style_chart(fig_box)
        st.plotly_chart(fig_box, width="stretch")

    with c2:
        st.subheader("Kolom yang sudah terisi")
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
            color_discrete_sequence=[BRAND_SOFT],
            range_x=[0, 110],
        )
        style_chart(fig_comp).update_traces(texttemplate="%{x}%", textposition="inside", insidetextanchor="end", textfont_color="#FFFFFF")
        st.plotly_chart(fig_comp, width="stretch")

    st.subheader("Produk yang datanya belum lengkap")
    missing_mask = df[["material", "size", "technique", "motif"]].isna().any(axis=1)
    incomplete = df.loc[missing_mask, ["code", "name", "categoryName", "material", "size", "technique", "motif"]].copy()
    incomplete = incomplete.fillna("belum diisi")
    incomplete.columns = ["Kode", "Nama Produk", "Kategori", "Bahan", "Ukuran", "Teknik", "Motif"]
    st.dataframe(incomplete, width="stretch", hide_index=True)

with tab_eval:
    from src.recommender.monitor import compare

    st.caption("Bagian ini untuk tim data. Pemilik cukup memperhatikan peringatan berwarna kuning.")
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
        st.subheader("Uji relevansi (24 skenario)")
        rel = metrics.get("relevansi_label_umkm")
        if isinstance(rel, dict):
            rel_df = pd.DataFrame(rel).T.reset_index().rename(columns={"index": "Konfigurasi"})
            st.dataframe(rel_df, width="stretch", hide_index=True)

        c1, c2 = st.columns(2)
        with c1:
            st.subheader("Panduan pilih kain (576 kombinasi)")
            guide_df = pd.DataFrame(metrics["panduan"]).T.reset_index().rename(columns={"index": "Konfigurasi"})
            fig_tie = px.bar(
                guide_df,
                x="Konfigurasi",
                y="rasio_seri@3",
                text="rasio_seri@3",
                color_discrete_sequence=[BRAND],
                labels={"rasio_seri@3": "Rasio skor seri di 3 teratas (makin kecil makin baik)"},
            )
            style_chart(fig_tie)
            st.plotly_chart(fig_tie, width="stretch")

        with c2:
            st.subheader("Produk serupa (22 produk)")
            sim_df = pd.DataFrame(metrics["produk_serupa"]).T.reset_index().rename(columns={"index": "Konfigurasi"})
            st.dataframe(sim_df, width="stretch", hide_index=True)

with tab_review:
    from assistant_review import render_review
    render_review(load_primary_products())

with tab_table:
    st.subheader(f"{len(filtered)} produk")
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
        "Unduh tabel (CSV)",
        data=csv_bytes,
        file_name="katalog_putrimas_terfilter.csv",
        mime="text/csv",
    )
