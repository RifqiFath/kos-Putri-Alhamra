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

# Copy source code
COPY src/ /app/src/
COPY data/ /app/data/
COPY models/ /app/models/

# Environment
ENV AI_API_KEY=""
ENV GOOGLE_API_KEY=""
ENV ALLOWED_ORIGINS="*"

# Expose FastAPI port
EXPOSE 8000

# Startup: gunicorn + uvicorn (standard for production)
CMD ["uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "8000"]