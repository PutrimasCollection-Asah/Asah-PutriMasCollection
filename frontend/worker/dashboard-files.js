// Daftar eksplisit. Jangan sertakan workbook mentah, sheet pengguna, .env atau data akun.
import app from "../../ml/dashboard/app.py";
import loader from "../../ml/dashboard/loader.py";
import dataset from "../../ml/src/recommender/dataset.py";
import model from "../../ml/src/recommender/model.py";
import monitor from "../../ml/src/recommender/monitor.py";
import text from "../../ml/src/recommender/text.py";
import rules from "../../ml/src/recommender/rules.py";
import evaluate from "../../ml/src/recommender/evaluate.py";
import baseline from "../../ml/data/processed/catalog.json" with { type: "json" };
import snapshot from "../../ml/data/eval/ranking_reference.json" with { type: "json" };
import labels from "../../ml/data/eval/relevance_labels.csv";

export const files = {
  "app.py": 'import runpy\nrunpy.run_path("dashboard/app.py", run_name="__main__")',
  "dashboard/app.py": app,
  "dashboard/loader.py": loader,
  "src/__init__.py": "",
  "src/recommender/__init__.py": "",
  "src/recommender/dataset.py": dataset,
  "src/recommender/model.py": model,
  "src/recommender/monitor.py": monitor,
  "src/recommender/text.py": text,
  "src/recommender/rules.py": rules,
  "src/recommender/evaluate.py": evaluate,
  "baseline.json": JSON.stringify(baseline.products),
  "data/eval/ranking_reference.json": JSON.stringify(snapshot),
  "data/eval/relevance_labels.csv": labels,
};
