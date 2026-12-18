"""Koneksi keluar saja. Tujuan dan operasi FastAPI ditetapkan di sini."""
import json
import time
from pathlib import Path
from urllib.request import Request, urlopen

from websockets.sync.client import connect


def generate(data):
    req = Request(
        "http://fastapi:7860/internal/product-description",
        data=json.dumps(data).encode(),
        headers={"Content-Type": "application/json"},
    )
    with urlopen(req, timeout=230) as response:
        return json.load(response)


def run():
    # Muat model sebelum menerima permintaan dengan batas waktu fungsi serverless.
    generate({"name": "Syal Putri Mas", "category": "syal"})
    key = Path("/run/secrets/device_key").read_text().strip()
    while True:
        try:
            with connect(
                "wss://putrimas-ai.reamura.workers.dev/connect",
                additional_headers={"Authorization": "Bearer " + key},
                max_size=16384,
                ping_interval=30,
                ping_timeout=25,
                proxy=None,
            ) as socket:
                print("Terhubung ke Cloudflare", flush=True)
                for raw in socket:
                    job = json.loads(raw)
                    try:
                        output = generate(job["input"])
                    except (ValueError, OSError):
                        output = None
                    socket.send(json.dumps({"id": job["id"], "output": output}))
        except Exception as error:
            print("Sambungan terputus", type(error).__name__, flush=True)
        time.sleep(15)


if __name__ == "__main__":
    run()
