# Layanan model rekomendasi (FastAPI) untuk Hugging Face Spaces (Docker) atau host lain.
FROM python:3.12-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
COPY requirements-api.txt ./
RUN pip install -r requirements-api.txt
ARG WITH_WRITER=0
RUN if [ "$WITH_WRITER" = "1" ]; then \
    pip install torch==2.8.0+cpu --index-url https://download.pytorch.org/whl/cpu && \
    pip install transformers==4.57.3 && \
    python -c "from huggingface_hub import snapshot_download; snapshot_download('sentence-transformers/all-MiniLM-L6-v2',local_dir='/models/embedding',allow_patterns=['config.json','model.safetensors','tokenizer.json','tokenizer_config.json','vocab.txt','special_tokens_map.json'])"; fi
COPY src ./src
COPY data/processed/catalog.json ./data/processed/catalog.json
COPY data/processed/fabric-examples.json ./data/processed/fabric-examples.json
COPY models ./models
RUN useradd -m -u 1000 app && chown -R app /app
USER app
EXPOSE 7860
CMD ["sh", "-c", "exec uvicorn src.serving.app:app --host 0.0.0.0 --port ${PORT:-7860}"]
