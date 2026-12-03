# Audit Pemenuhan Checklist - Next Gen AI Engineer (A26-CS136)

Dokumen ini mencatat bukti pemenuhan kriteria kompetensi Capstone Jalur AI secara jujur dan dapat diverifikasi langsung dari kode, notebook, artefak metadata, benchmark latensi, dan hasil uji otomatis.

## 1. Main Quest (Wajib)

| ID | Kriteria | Status | Bukti / Lokasi |
|---|---|---|---|
| MQ1 | Penjelasan masalah di README | ✅ | `README.md` Bagian 9.1. Deskripsi 3 masalah utama (Klasifikasi Laporan, Intent & Chatbot RAG, Prediksi Perpanjangan Sewa). |
| MQ2 | Model sesuai data DS | ✅ | `data/` (`laporan.csv` 765 baris, `intent.csv` 400 baris, `hunian.csv` 500 baris) terhubung ke `src/train.py` dan `src/train_prediksi.py`. |
| MQ3 | Preprocessing Data | ✅ | `src/preprocess.py` (`Preprocessor.clean` & `TfidfVectorizer` dalam `Pipeline`), `src/features.py` (`tambah_fitur_turunan`), `ColumnTransformer` di `src/train_prediksi.py`, serta eksperimen perbandingan PySastrawi di `README.md` Bagian 9.3 & `notebooks/evaluasi_model.ipynb`. |
| MQ4 | Sumber item dicantumkan | ✅ | `README.md` Bagian 9.2 mencantumkan tabel sumber dataset dummy (beserta Data Dictionary, cara pembuatan & keterbatasannya), `data/faq.json` (29 entri), library Python beserta versinya (`requirements.txt`), model pretrained (`paraphrase-multilingual-MiniLM-L12-v2`), dan Google Gemini API. |
| MQ5 | Fitur Generative AI (RAG) | ✅ | `src/rag/engine.py` & `src/rag/vectorstore.py` (Hybrid Retrieval ChromaDB + TF-IDF, Sub-Query Retrieval multi-topik, normalisasi singkatan/typo/akhiran `-nya`, guard *hybrid prompt injection*, Gemini API + `GEMINI_TIMEOUT`, dukungan `riwayat` percakapan & fallback WhatsApp Pak Yusuf); `data/faq.json` (29 item fakta operasional terbaru + `kata_kunci`). |
| MQ6 | Perbandingan Model (min 2) | ✅ | `src/train.py` (3 model: `LogisticRegression`, `CalibratedLinearSVC`, `ComplementNB`), `src/train_prediksi.py` (4 model: `LogisticRegression`, `CalibratedLinearSVC`, `RandomForest`, `GradientBoosting`), dan `README.md` Bagian 9.5 beserta alasan pemilihan & trade-off. |
| MQ7 | REST API FastAPI Online | ✅ | Layanan FastAPI di `src/main.py` (`/health`, `/docs`, `/api/v1/*`, `CORSMiddleware`, rate limiting, benchmark 20 request `< 45 ms` di `tests/eval_latency.py` & `README.md` Bagian 9.7B) dengan deployment Azure Container Apps (`alhamra-ai.thankfulriver-6acc05f6.indonesiacentral.azurecontainerapps.io`). |

## 2. Side Quest (Nilai Tambah)

| ID | Kriteria | Status | Bukti / Lokasi |
|---|---|---|---|
| SQa | Penanganan Imbalanced Data | ✅ | Tabel distribusi kelas untuk `laporan.csv`, `intent.csv` (400 baris / 80 per kelas), dan `hunian.csv` (379 tidak vs 121 ya) di `README.md` Bagian 9.4; ditangani dengan `class_weight='balanced'`, split stratified 80/20, dan augmentasi khusus train. |
| SQb | Peningkatan Kinerja | ✅ | Eksperimen Before vs After di `src/train.py` (`GridSearchCV` + augmentasi khusus train) dan `src/train_prediksi.py` (Before vs After Feature Engineering 3 fitur rasio). Hasil lengkap di `README.md` Bagian 9.6. |
| SQc | Evaluasi Data Uji (Metrik) | ✅ | Evaluasi bebas data leakage pada holdout test: Laporan Kategori `0.8800`, Laporan Urgensi `0.8652`, Intent `0.8866` (memenuhi FR5 ≥ 0.85), Prediksi Sewa `0.8075` (Recall Kelas 0 `0.8684` memenuhi FR2 ≥ 0.70) di `notebooks/evaluasi_model.ipynb`, `models/metadata.json`, & `models/prediksi_metadata.json`. |
| SQd | Model Tambahan (Prediksi) | ✅ | `src/train_prediksi.py` + `src/features.py`: `CalibratedLinearSVC + FE` (`f1_macro` holdout `0.8075`, `recall_tidak_perpanjang` `0.8684 >= 0.70`, `roc_auc` `0.9441`, `versi_model` `prediksi-v2` dimuat dinamis di `src/main.py`). |
| SQe | Sistem RAG Lengkap | ✅ | Implementasi Hybrid Retrieval di `src/rag/vectorstore.py` (ChromaDB `paraphrase-multilingual-MiniLM-L12-v2` + TF-IDF kata/karakter n-gram) & `src/rag/engine.py` (`gemini-3.5-flash-lite`, `RAG_MAX_DISTANCE=0.65`, `normalize_rag_query`, `_split_subqueries` *round-robin* hingga 5 sub-query & 8 dokumen); unit test lulus di `tests/test_rag.py` dan uji live `tests/eval_chatbot.py` mencetak **48/48 (100.0%) FAQ LULUS** termasuk pemecahan koma & 5 pertanyaan sekaligus (`docs/management/hasil-uji-chatbot.md`, `README.md` Bagian 9.10). |
| SQf | Klasifikasi Intent (min 4) | ✅ | 5 Intent (`info_kos`, `laporan`, `tagihan`, `hubungi_pemilik`, `luar_konteks`) pada `data/intent.csv` (400 baris seimbang, Holdout F1-Macro `0.8866`) dan `src/channels/router.py`. |
| SQg | Prompt Terstruktur | ✅ | Prompt template persona "Alhamra AI" dengan 3 contoh few-shot, `RIWAYAT PERCAKAPAN` (maks. 4 pesan terakhir), `KONTEKS`, aturan jawaban terstruktur bebas Markdown mentah (`clean_chat_formatting`), serta aturan anti-jailbreak & grounding di `src/rag/engine.py`. |
| SQh | Penolakan Luar Konteks | ✅ | Pertahanan 3 lapis aktif + guard *hybrid prompt injection*: Lapisan 1 (`is_prompt_injection` + intent `luar_konteks` di `src/main.py`), Lapisan 2 threshold `RAG_MAX_DISTANCE=0.65` pada Hybrid Retrieval, Lapisan 3 fallback prompt + tautan WhatsApp Pak Yusuf; uji live `tests/eval_chatbot.py` mencetak **10/10 (100.0%) Luar Konteks LULUS** termasuk topik dekat & prompt injection, dan tabel 10 kasus tercantum langsung di `README.md` Bagian 9.10 & `docs/management/hasil-uji-chatbot.md`. |
| SQi | Kontrak API di Awal | ✅ | `docs/api-contract.md` mendokumentasikan seluruh endpoint inferensi, chatbot pertahanan 3 lapis, health check, webhook Telegram & WhatsApp, dan kode error (`400`–`504`). |
| SQj | Penanganan Kegagalan | ✅ | Global Exception Handler (`validation_error_handler`, `http_error_handler`), deteksi kuota Gemini `429 KUOTA_HABIS`, timeout `504 LAYANAN_AI_LAMBAT`, sanitasi error `502`, rate limiter `429` (dengan `/health` & `/docs` dibebaskan), auth `401` (`hmac.compare_digest`), tabel skenario di `README.md` Bagian 9.7A, dan teruji otomatis oleh `tests/` (**35/35 unit test lulus**). |
| SQk | Kanal WA / Telegram | ✅ | Router percakapan bersama `src/channels/router.py` (pilihan menu angka `1`–`4`, fallback RAG saat keyakinan rendah, formatter `format_telegram_html` & `format_whatsapp_text`), `POST /api/v1/webhook_telegram` (`parse_mode="HTML"` + fallback plain text 400, `/start` & `/help`, opsional `TELEGRAM_WEBHOOK_SECRET`), `GET/POST /api/v1/webhook_whatsapp` (Meta Cloud API + opsional `X-Hub-Signature-256`), dan unit test lengkap di `tests/test_channels.py`. |
| SQl | Dokumentasi API (Swagger) | ✅ | Swagger UI otomatis di `/docs` dilengkapi skema keamanan `APIKeyHeader` (`X-API-Key` / tombol Authorize) dan contoh payload Bahasa Indonesia (`ConfigDict` di `src/schemas.py`), diverifikasi di `tests/test_api.py`. |

---
**Status Akhir: 19/19 Kriteria Terpenuhi (✅).**
Audit diperbarui pada: 3 Desember 2026.
