import json
from types import SimpleNamespace

import pytest

from src.serving.local_agent import choose


def test_local_agent(monkeypatch):
    monkeypatch.setenv("AGNO_TELEMETRY", "false")
    pytest.importorskip("ollama")
    agent = pytest.importorskip("agno.agent").Agent
    responses = iter(['{"pilihan":0}', '{"pilihan":-1}', '{"pilihan":true}'])

    def run(self, prompt):
        assert self.model.host == "http://127.0.0.1:11434"
        assert self.telemetry is False
        assert "Syal" in prompt
        return SimpleNamespace(content=next(responses))

    monkeypatch.setattr(agent, "run", run)
    assert choose([], ["Syal"]) == "Syal"
    for _ in range(2):
        with pytest.raises(RuntimeError):
            choose([], ["Syal"])


def test_ollama_request(monkeypatch):
    monkeypatch.setenv("AGNO_TELEMETRY", "false")
    pytest.importorskip("ollama")
    pytest.importorskip("agno.agent")
    import httpx
    from src.serving.writer import generate_text

    monkeypatch.setenv("LOCAL_ENGINE", "agno-ollama")
    requests = []

    def send(self, request, **kwargs):
        requests.append((str(request.url), json.loads(request.content)))
        return httpx.Response(200, request=request, json={
            "model": "qwen2.5:1.5b", "done": True,
            "message": {"role": "assistant", "content": '{"pilihan":1}'},
        })

    monkeypatch.setattr(httpx.Client, "send", send)
    assert generate_text([], ["Syal", "Songket"]) == "Songket"
    [(url, body)] = requests
    assert url == "http://127.0.0.1:11434/api/chat"
    assert body["model"] == "qwen2.5:1.5b"
    assert body["format"]["properties"]["pilihan"]["enum"] == [0, 1]
