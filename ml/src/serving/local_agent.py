"""Pilihan khusus demonstrasi di mesin lokal, tanpa akses alat atau riwayat."""
import json


def choose(messages, candidates):
    from agno.agent import Agent
    from agno.models.ollama import Ollama

    if not candidates:
        raise ValueError("Tidak ada kalimat yang sesuai")
    # Grammar yang sama dengan jalur Transformers. Model hanya memilih indeks.
    options = candidates[:8]
    agent = Agent(
        model=Ollama(
            id="qwen2.5:1.5b", host="http://127.0.0.1:11434",
            client_params={"timeout": 90, "trust_env": False},
            options={"temperature": 0, "num_predict": 24},
            format={"type": "object", "properties": {
                "pilihan": {"type": "integer", "enum": list(range(len(options)))}
            }, "required": ["pilihan"]},
        ),
        instructions="Pilih kalimat katalog Indonesia paling alami dan sesuai data. Kembalikan JSON pilihan indeks mulai dari 0.",
        telemetry=False, markdown=False,
    )
    try:
        result = agent.run(json.dumps({
            "konteks": messages, "kalimat": dict(enumerate(options))
        }, ensure_ascii=False))
        idx = json.loads(result.content)["pilihan"]
        if type(idx) is not int or not 0 <= idx < len(options):
            raise ValueError("Indeks tidak sesuai")
        return options[idx]
    except Exception as exc:
        raise RuntimeError("Agno atau Ollama lokal tidak siap") from exc
