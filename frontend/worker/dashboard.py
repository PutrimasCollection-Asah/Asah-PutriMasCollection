"""Dasbor Streamlit ringan untuk browser admin, tanpa koneksi database."""

import json
from pathlib import Path
from statistics import median

import streamlit as st

st.set_page_config(page_title="Dasbor Bisnis PutriMas", layout="wide")
products = json.loads(Path("catalog.json").read_text())
scores = json.loads(Path("metrics.json").read_text())
st.title("Katalog PutriMas")
st.caption(f"Streamlit · {len(products)} produk dari katalog website. Muat ulang halaman untuk mengambil data baru.")
if not products:
    st.info("Belum ada produk yang diterbitkan.")
    st.stop()

cats = sorted({p["categoryName"] for p in products})
events = ["pernikahan", "wisuda", "formal", "kasual"]
left, right = st.columns(2)
category = left.selectbox("Kategori", ["Semua", *cats])
event = right.selectbox("Acara", ["Semua", *events])
rows = [
    p for p in products
    if category in ("Semua", p["categoryName"])
    and (event == "Semua" or event in p["occasions"])
]
if not rows:
    st.info("Belum ada produk untuk kombinasi ini. Coba kategori atau acara lain.")
    st.stop()

a, b, c = st.columns(3)
a.metric("Produk terpilih", len(rows))
prices = [p["price"] for p in rows if p["price"]]
b.metric("Median harga", f"Rp{median(prices):,.0f}".replace(",", ".") if prices else "—")
c.metric("Jumlah stok", sum(p["stock"] or 0 for p in rows))
gap, quality, evaluation, table = st.tabs(["Cakupan acara", "Kelengkapan", "Evaluasi model", "Produk"])
with gap:
    st.caption("Jumlah produk per acara dan kategori. Satu produk dapat cocok untuk beberapa acara.")
    st.dataframe([
        {"Acara": e.title(), **{
            k: sum(e in p["occasions"] and p["categoryName"] == k for p in rows)
            for k in cats if category in ("Semua", k)
        }} for e in events if event in ("Semua", e)
    ], hide_index=True)
with quality:
    fields = {"material": "Bahan", "size": "Ukuran", "motif": "Motif", "technique": "Teknik"}
    missing = [{"Produk": p["name"], "Belum diisi": ", ".join(v for k, v in fields.items() if not p[k])}
               for p in rows if any(not p[k] for k in fields)]
    if missing:
        st.dataframe(missing, hide_index=True)
    else:
        st.success("Semua atribut terisi.")
with evaluation:
    st.caption("Hasil evaluasi katalog acuan. Filter di atas tidak mengubah hasil pengujian.")
    st.dataframe([{"Konfigurasi": name, **score} for name, score in scores.items()], hide_index=True)
with table:
    st.dataframe([{"Nama": p["name"], "Kategori": p["categoryName"], "Harga (Rp)": p["price"],
                   "Stok": p["stock"]} for p in rows], hide_index=True)
