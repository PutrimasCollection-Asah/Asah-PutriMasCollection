"""Panel admin untuk memeriksa model dan mengumpulkan keputusan pemilik."""
import json
from pathlib import Path

import pandas as pd
import plotly.express as px
import streamlit as st

from src.assistant import features, predict
from src.recommender.dataset import LABELS
from src.recommender.evaluate import load_relevance, relevance_metrics
from src.recommender.model import ModelConfig

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return json.loads((ROOT / path).read_text(encoding="utf8"))


def classify(text, model):
    return predict(features(text, model), model) or "Tidak dikenali"


def evaluate_cases(models, rows, task, split):
    return [
        {"Contoh": r["text"], "Label": r["expected"],
         "Prediksi": classify(r["text"], models[task])}
        for r in rows if r["task"] == task and r["split"] == split
    ]


def review_labels(rows, decisions, slugs):
    """Hanya nilai keputusan eksplisit. Jangan menganggap label tim sudah disetujui."""
    result = []
    for i, row in enumerate(rows):
        decision = decisions.get(i)
        if decision is None:
            continue
        if not decision or len(set(decision)) != len(decision) or not set(decision) <= slugs:
            raise ValueError("Pilihan harus berasal dari katalog acuan dan tidak boleh kosong.")
        result.append({**row, "relevant_slugs": ";".join(decision)})
    return result


def show_models():
    models = read("models/assistant.json")
    evaluation = read("data/eval/assistant.json")
    if evaluation["version"] != models["version"]:
        st.error("Versi evaluasi dan model berbeda. Bangun ulang artefak asisten.")
        return
    st.caption("Contoh sintetis, tanpa riwayat pelanggan. Hasil ini mengukur model mentah sebelum aturan toko.")
    question = st.text_input("Uji kalimat tanpa data pribadi", "Produk salah kirim", max_chars=200)
    left, right = st.columns(2)
    left.metric("Jenis pertanyaan", classify(question, models["intent"]))
    right.metric("Sentimen", classify(question, models["sentiment"]))
    st.caption("Model sentimen hanya dilatih untuk dua kelas opini. Pertanyaan netral dapat salah diberi sentimen.")
    task = st.radio("Model", ["Intent", "Sentimen"], horizontal=True)
    task = "intent" if task == "Intent" else "sentiment"
    split = st.radio("Data uji", ["Tantangan", "Dasar"], horizontal=True)
    df = pd.DataFrame(evaluate_cases(models, evaluation["cases"], task, split))
    errors = df[df.Label != df.Prediksi]
    a, b, c = st.columns(3)
    a.metric("Contoh latih", evaluation[task]["train"])
    b.metric("Prediksi benar", f"{len(df)-len(errors)} / {len(df)}")
    c.metric("Akurasi", f"{100*(1-len(errors)/len(df)):.1f}%")
    matrix = pd.crosstab(df.Label, df.Prediksi).reindex(
        index=models[task]["labels"],
        columns=models[task]["labels"] + (["Tidak dikenali"] if "Tidak dikenali" in df.Prediksi.values else []),
        fill_value=0,
    )
    fig = px.imshow(matrix, text_auto=True, color_continuous_scale="OrRd", aspect="auto",
                    labels={"x":"Prediksi", "y":"Label acuan", "color":"Contoh"})
    fig.update_layout(height=310, margin=dict(l=5, r=5, t=12, b=5))
    st.plotly_chart(fig, width="stretch")
    show_errors = st.checkbox("Hanya prediksi yang keliru", value=True)
    if show_errors and errors.empty:
        st.success("Semua contoh dalam kelompok ini terklasifikasi dengan benar.")
    else:
        st.dataframe(errors if show_errors else df, hide_index=True, width="stretch")
    st.download_button("Unduh prediksi CSV", df.to_csv(index=False).encode("utf-8-sig"),
                       f"{task}-{split}.csv","text/csv")


def show_examples(products):
    examples = read("data/processed/fabric-examples.json")
    st.caption("Sumber contoh gaya RAG dari " + examples["model"] + " yang telah ditinjau. "
               "Hanya atribut katalog publik yang dipakai saat pembuatan. Tidak ada panggilan API dari panel ini.")
    names = {p["code"]:p for p in products if p["code"] in examples["descriptions"]}
    code = st.selectbox("Produk referensi", list(names), format_func=lambda c:f"{c} · {names[c]['name']}")
    a, b = st.columns(2)
    a.markdown("**Deskripsi katalog acuan**")
    a.write(names[code].get("description") or "Belum ada deskripsi.")
    b.markdown("**Contoh gaya hasil kurasi**")
    b.write(examples["descriptions"][code])
    st.caption("Periksa bahan, teknik, motif dan asal dengan kurator sebelum digunakan.")
    st.download_button("Unduh contoh terpilih", examples["descriptions"][code],
                       f"{code}-contoh.txt", "text/plain")


def show_labels(products):
    rows = load_relevance()
    names = {p["slug"]:p["name"] for p in products}
    decisions = st.session_state.setdefault("review_decisions", {})
    st.caption("Gunakan bersama pemilik. Keputusan hanya bertahan selama sesi ini. "
               "Unduh berkas sebelum menutup halaman. Tidak mengubah model produksi.")
    def title(i):
        fields = [LABELS[k][rows[i][k]] for k in ("occasion","category","priceRange","trait") if rows[i].get(k)]
        return f"{i+1}. " + " · ".join(fields)
    i = st.selectbox("Skenario pembeli", range(len(rows)), format_func=title)
    proposed = rows[i]["relevant_slugs"].split(";")
    st.write("Usulan tim — " + ", ".join(names[s] for s in proposed))
    choice = st.multiselect("Produk yang dinilai relevan oleh pemilik", list(names),
                            default=decisions.get(i,proposed), format_func=names.get, key=f"review-{i}")
    left, right = st.columns(2)
    if left.button("Catat keputusan pemilik", disabled=not choice):
        decisions[i] = list(choice)
    if right.button("Batalkan keputusan", disabled=i not in decisions):
        decisions.pop(i)
    reviewed = review_labels(rows, decisions, set(names))
    st.progress(len(reviewed)/len(rows), text=f"{len(reviewed)} dari {len(rows)} skenario ditinjau")
    if not reviewed:
        return
    if len(reviewed) == len(rows):
        metrics = relevance_metrics(products, reviewed, ModelConfig())
        st.metric("F1@3 dengan keputusan pemilik", metrics["f1@3"])
    else:
        st.info("F1@3 dihitung setelah semua skenario ditinjau agar cakupannya sebanding.")
    df = pd.DataFrame(reviewed)
    st.dataframe(df, hide_index=True, width="stretch")
    st.download_button("Unduh hasil tinjauan CSV", df.to_csv(index=False).encode("utf8"),
                       f"tinjauan-{len(reviewed)}-skenario.csv","text/csv")


def render_review(products):
    st.subheader("Uji asisten dan validasi bersama pemilik")
    st.caption("Panel ini memakai data acuan tetap. Filter, data live, dan unggahan Excel tidak mengganti acuan.")
    section = st.radio("Pilih pemeriksaan", ["Klasifikasi", "Contoh deskripsi AI", "Validasi rekomendasi"],
                       horizontal=True)
    if section == "Klasifikasi":
        show_models()
    elif section == "Contoh deskripsi AI":
        show_examples(products)
    else:
        show_labels(products)
