FROM python:3.12-slim

# Install system deps (minimal)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Set working dir
WORKDIR /app

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy source code & data
COPY src/ /app/src/
COPY data/ /app/data/

# Environment
ENV AI_API_KEY=""
ENV GOOGLE_API_KEY=""
ENV ALLOWED_ORIGINS="*"

# Train model & pre-index ChromaDB during build (so runtime stays fast & offline-ready)
RUN rm -rf /app/data/chroma_db && \
    python -m src.train && \
    python -m src.train_prediksi && \
    python -c "from src.rag.vectorstore import VectorStore; vs=VectorStore(); vs.add_documents_from_json('data/faq.json')"

# Expose FastAPI port
EXPOSE 8000

# Startup: gunicorn + uvicorn (standard for production)
CMD ["uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "8000"]