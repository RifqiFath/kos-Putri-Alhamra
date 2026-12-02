# Audit Pemenuhan Checklist - Next Gen AI Engineer (A26-CS136)

Dokumen ini mencatat bukti pemenuhan kriteria kompetensi Capstone Jalur AI secara jujur dan dapat diverifikasi langsung dari kode, notebook, artefak metadata, dan hasil uji otomatis.

## 1. Main Quest (Wajib)

| ID | Kriteria | Status | Bukti / Lokasi |
|---|---|---|---|
| MQ1 | Penjelasan masalah di README | ✅ | `README.md` Bagian 8.1. Deskripsi 3 masalah utama (Klasifikasi Laporan, Intent & Chatbot RAG, Prediksi Perpanjangan Sewa). |
| MQ2 | Model sesuai data DS | ✅ | `data/` (`laporan.csv`, `intent.csv`, `hunian.csv`) terhubung ke `src/train.py` dan `src/train_prediksi.py`. |
| MQ3 | Preprocessing Data | ✅ | `src/preprocess.py` (`Preprocessor.clean` & `TfidfVectorizer` dalam `Pipeline`), `src/features.py` (`tambah_fitur_turunan`), dan `ColumnTransformer` di `src/train_prediksi.py`. Lihat `README.md` Bagian 8.3. |
| MQ4 | Sumber item dicantumkan | ✅ | `README.md` Bagian 8.2 mencantumkan tabel sumber dataset dummy (beserta cara pembuatan & keterbatasannya), `data/faq.json`, library Python, model pretrained (`paraphrase-multilingual-MiniLM-L12-v2`), dan Google Gemini API. |
| MQ5 | Fitur Generative AI (RAG) | ✅ | `src/rag/engine.py` & `src/rag/vectorstore.py` (ChromaDB + Gemini API + dukungan `riwayat` percakapan & fallback WhatsApp Pak Yusuf); `data/faq.json` (24 item sinkron dengan landing page). |
| MQ6 | Perbandingan Model (min 2) | ✅ | `src/train.py` (3 model: `LogisticRegression`, `CalibratedLinearSVC`, `ComplementNB`), `src/train_prediksi.py` (4 model: `LogisticRegression`, `CalibratedLinearSVC`, `RandomForest`, `GradientBoosting`), dan `README.md` Bagian 8.5 beserta alasan pemilihan & trade-off. |
| MQ7 | REST API FastAPI Online | ✅ | Layanan FastAPI di `src/main.py` (`/health`, `/docs`, `/api/v1/*`, `CORSMiddleware`, rate limiting) dengan deployment Azure Container Apps (`alhamra-ai.thankfulriver-6acc05f6.indonesiacentral.azurecontainerapps.io`). |

## 2. Side Quest (Nilai Tambah)

| ID | Kriteria | Status | Bukti / Lokasi |
|---|---|---|---|
| SQa | Penanganan Imbalanced Data | ✅ | Tabel distribusi kelas untuk `laporan.csv`, `intent.csv`, dan `hunian.csv` (379 tidak vs 121 ya) di `README.md` Bagian 8.4; ditangani dengan `class_weight='balanced'`, split stratified 80/20, dan augmentasi khusus train. |
| SQb | Peningkatan Kinerja | ✅ | Eksperimen Before vs After di `src/train.py` (`GridSearchCV` + augmentasi khusus train) dan `src/train_prediksi.py` (Before vs After Feature Engineering 3 fitur rasio). Hasil lengkap di `README.md` Bagian 8.6. |
| SQc | Evaluasi Data Uji (Metrik) | ✅ | Evaluasi bebas data leakage (`Pipeline` + split sebelum TF-IDF/augmentasi/scaling) pada holdout test di `src/train.py`, `src/train_prediksi.py`, `notebooks/evaluasi_model.ipynb`, serta `models/metadata.json` & `models/prediksi_metadata.json`. |
| SQd | Model Tambahan (Prediksi) | ✅ | `src/train_prediksi.py` + `src/features.py`: `CalibratedLinearSVC + FE` (`f1_macro` holdout `0.8075`, `recall_tidak_perpanjang` `0.8684 >= 0.70` memenuhi FR2, `roc_auc` `0.9441`). |
| SQe | Sistem RAG Lengkap | ⏳ | Implementasi lengkap di `src/rag/vectorstore.py` (ChromaDB + `paraphrase-multilingual-MiniLM-L12-v2`) & `src/rag/engine.py` (Gemini API); unit test mock lulus di `tests/test_rag.py`, sedangkan uji live `tests/eval_chatbot.py` menunggu pengisian `GOOGLE_API_KEY` di `.env`. |
| SQf | Klasifikasi Intent (min 4) | ✅ | 5 Intent (`info_kos`, `laporan`, `tagihan`, `hubungi_pemilik`, `luar_konteks`) pada `data/intent.csv` dan `src/channels/router.py`. |
| SQg | Prompt Terstruktur | ✅ | Prompt template persona "Alhamra AI" dengan 3 contoh few-shot, `RIWAYAT PERCAKAPAN` (maks. 4 pesan terakhir), `KONTEKS`, dan aturan grounding di `src/rag/engine.py`. |
| SQh | Penolakan Luar Konteks | ⏳ | Logika penolakan threshold `RAG_MAX_DISTANCE` + deteksi fallback LLM beserta tautan WhatsApp Pak Yusuf (`https://wa.me/6281371958826?text=...`) teruji di `tests/test_rag.py`; verifikasi live 30+10 pertanyaan via `tests/eval_chatbot.py` menunggu `GOOGLE_API_KEY` di `.env`. |
| SQi | Kontrak API di Awal | ✅ | `docs/api-contract.md` mendokumentasikan seluruh endpoint inferensi, chatbot, health check, webhook Telegram & WhatsApp, dan kode error. |
| SQj | Penanganan Kegagalan | ✅ | Global Exception Handler (`validation_error_handler`, `http_error_handler`), deteksi kuota Gemini `429 KUOTA_HABIS`, rate limiter `429`, auth `401`, dan teruji otomatis oleh `tests/` (24/24 unit test lulus). |
| SQk | Kanal WA / Telegram | ✅ | Router percakapan bersama `src/channels/router.py`, `POST /api/v1/webhook_telegram` (chat_id dinamis), `GET/POST /api/v1/webhook_whatsapp` (Meta Cloud API), dan unit test lengkap di `tests/test_channels.py`. |
| SQl | Dokumentasi API (Swagger) | ✅ | Swagger UI otomatis via FastAPI di `/docs`. |

---
**Ringkasan Status:** 17/19 item terverifikasi penuh (✅) dan 2 item (`SQe`, `SQh`) terimplementasi serta lulus unit test mock, tinggal menunggu pengisian `GOOGLE_API_KEY` di `.env` untuk eksekusi uji live `tests/eval_chatbot.py` → `docs/management/hasil-uji-chatbot.md`.  
Audit diperbarui pada: 2 Desember 2026.
