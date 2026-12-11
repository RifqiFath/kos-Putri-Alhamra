# AI Architecture - Alhamra AI

Arsitektur layanan AI untuk **Kos Putri Alhamra** menggunakan pendekatan microservice modular berbasis **FastAPI** (`ai-service/`) yang terintegrasi dengan Backend Express, Frontend React, serta kanal Telegram Bot dan WhatsApp Cloud API.

## 1. Komponen Utama
- **FastAPI Gateway (`src/main.py` & `src/schemas.py`)**: Melayani endpoint inferensi, observabilitas (`/health` + header `X-Process-Time-Ms`), autentikasi `X-API-Key` (`hmac.compare_digest`), CORS, rate limiter (`RATE_LIMIT_COUNT=60` dengan dukungan `X-Forwarded-For` + pruning), serta webhook asinkron (`run_in_threadpool` + `BackgroundTasks` + deduplikasi ID pesan).
- **Text Preprocessing & FeatureUnion (`src/preprocess.py` & `src/train.py`)**: `Preprocessor.clean()` + `get_hybrid_tfidf_vectorizer()` memakai `FeatureUnion` gabungan Word TF-IDF (`1–2 gram`) dan Char N-Gram TF-IDF (`char_wb 3–5`) di dalam `Pipeline` bebas data leakage.
- **Model Klasifikasi Laporan (`POST /api/v1/laporan`)**: `CalibratedLinearSVC` dilatih pada `1.050` keluhan unik seimbang (Holdout Kategori `0.9336`, Urgensi `0.8722`), dilengkapi flag `perlu_ditinjau` berbasis `min(kat_conf, urg_conf) < 0.70` dan field explainable AI `alasan`.
- **Model Klasifikasi Intent (`POST /api/v1/intent`)**: `CalibratedLinearSVC` pada `400` sampel unik seimbang 5 kelas (`info_kos`, `laporan`, `tagihan`, `hubungi_pemilik`, `luar_konteks`; Holdout `0.9130`, recall `luar_konteks` `1.000`).
- **Model Prediksi Retensi Penghuni (`POST /api/v1/prediksi`)**: `SoftVotingEnsemble` (`CalibratedRBFSVC [2] + ExtraTrees [1] + RandomForest [1]`) + 3 fitur rasio turunan (`src/features.py`) pada `705` baris unik asli DS Rifqi (Holdout F1 `0.8549`, Recall Kelas 0 `0.9100`, ROC-AUC `0.9344`), dilengkapi explainable AI `faktor_risiko`.
- **Hybrid + Sub-Query RAG Engine (`src/rag/vectorstore.py` & `src/rag/engine.py`)**: ChromaDB (`paraphrase-multilingual-MiniLM-L12-v2`) + TF-IDF kata/karakter n-gram atas `29` FAQ (`data/faq.json`), *round-robin* Sub-Query Retrieval hingga 5 topik, normalisasi slang/typo (`difflib`), pertahanan 3 lapis + guard *prompt injection* bilingual, SDK resmi `google-genai` (`gemini-3.5-flash-lite`, `system_instruction` terpisah, `temperature=0.2`, smart retry), serta in-memory TTL response cache (`900` detik).
- **Channel Router & Emergency Alert (`src/channels/router.py` & `src/main.py`)**: Router bersama untuk Telegram Bot (`POST /api/v1/webhook_telegram`) dan WhatsApp Cloud API (`GET`/`POST /api/v1/webhook_whatsapp`), plus notifikasi darurat otomatis ke Telegram pemilik (`TELEGRAM_CHAT_ID`) saat laporan berurgensi `tinggi`.

## 2. Alur Data
1. Pengguna mengirim permintaan melalui Web App (Backend Express), Telegram Bot, atau WhatsApp Cloud API.
2. Permintaan chatbot melalui pertahanan Lapisan 1 (guard *prompt injection*, filter `luar_konteks`, dan routing aman `laporan`/`tagihan`).
3. Pertanyaan FAQ masuk ke `RAGEngine` (cek TTL cache single-turn → Hybrid + Sub-Query Retrieval ChromaDB → threshold `RAG_MAX_DISTANCE=0.65` → Gemini `google-genai` dengan `system_instruction` & `temperature=0.2`).
4. Laporan kerusakan diklasifikasikan di `/api/v1/laporan` (menghasilkan `kategori`, `urgensi`, `keyakinan`, `perlu_ditinjau`, dan `alasan`), dan analitik retensi diproses batch di `/api/v1/prediksi` (menghasilkan `skor_risiko`, `risiko`, dan `faktor_risiko`).

## 3. Deployment & CI
- **Platform Produksi**: **Azure Container Apps** (`alhamra-ai.thankfulriver-6acc05f6.indonesiacentral.azurecontainerapps.io`, container registry `alhamraacrau.azurecr.io`).
- **Vector Store**: ChromaDB lokal di-pre-index saat build image `Dockerfile` (sekaligus pre-train artefak `.joblib`).
- **Database Transaksional**: PostgreSQL dikelola terpisah oleh Backend Express; AI Service bersifat *stateless* terhadap data transaksional.
- **CI Otomatis**: GitHub Actions (`.github/workflows/ai-ci.yml`) melatih artefak lokal dan menjalankan seluruh `pytest tests/ -v` pada setiap `push`/`pull_request` yang menyentuh `ai-service/**`.
