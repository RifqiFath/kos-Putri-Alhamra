FROM python:3.12-slim

# Install system deps (minimal)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Set working dir
WORKDIR /app

# Install CPU-only PyTorch first to avoid pulling multi-GB CUDA wheels in Azure Container Apps
COPY requirements.txt .
RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch && \
    pip install --no-cache-dir -r requirements.txt

# Copy source code & data
COPY src/ /app/src/
COPY data/ /app/data/

# Non-secret environment defaults (keep HuggingFace cache inside /app for non-root user)
ENV ALLOWED_ORIGINS="*" \
    HF_HOME="/app/.cache/huggingface"

# Train model & pre-index ChromaDB during build (so runtime stays fast & offline-ready)
RUN rm -rf /app/data/chroma_db && \
    python -m src.train && \
    python -m src.train_prediksi && \
    python -c "from src.rag.vectorstore import VectorStore; vs=VectorStore(); vs.add_documents_from_json('data/faq.json')"

# Run as non-root user with ownership of /app
RUN useradd --create-home --shell /bin/bash appuser && \
    chown -R appuser:appuser /app

USER appuser

# Expose FastAPI port
EXPOSE 8000

# Container healthcheck using stdlib urllib (no curl required)
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=5)" || exit 1

# Startup: uvicorn server
CMD ["uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "8000"]
