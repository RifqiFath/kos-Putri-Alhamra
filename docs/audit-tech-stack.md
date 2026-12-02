# Audit Pemenuhan Checklist - Next Gen AI Engineer (A26-CS136)

Dokumen ini mencatat bukti pemenuhan kriteria kompetensi Capstone Jalur AI.

## 1. Main Quest (Wajib)

| ID | Kriteria | Status | Bukti / Lokasi |
|---|---|---|---|
| MQ1 | Penjelasan masalah di README | ✅ | `README.md` Bagian 1. Deskripsi 3 masalah utama (Laporan, Intent, Prediksi). |
| MQ2 | Model sesuai data DS | ✅ | `data/` berisi gabungan data Rifqi (Data Science). `src/train_prediksi.py` menggunakan data hunian. |
| MQ3 | Preprocessing Data | ✅ | `src/preprocess.py` (Text cleaning & TF-IDF) dan `src/train_prediksi.py` (ColumnTransformer tabular). |
| MQ4 | Sumber item dicantumkan | ✅ | `README.md` Bagian 8. Sumber library, dataset dummy, dan model pretrained (Gemini, SentenceTransformers). |
| MQ5 | Fitur Generative AI (RAG) | ✅ | `src/rag/engine.py` menggunakan Google Gemini API untuk menjawab dari konteks `faq.json`. |
| MQ6 | Perbandingan Model (min 2) | ✅ | `src/train.py` membandingkan LogisticRegression dan LinearSVC. Alasan pemilihan SVC ada di `README.md` Bagian 5. |
| MQ7 | REST API FastAPI Online | ✅ | Deployed to Azure Container Apps (`alhamra-ai.thankfulriver-6acc05f6.indonesiacentral.azurecontainerapps.io`), `/health` returns 200, Swagger UI at `/docs` |

## 2. Side Quest (Nilai Tambah)

| ID | Kriteria | Status | Bukti / Lokasi |
|---|---|---|---|
| SQa | Penanganan Imbalanced Data | ✅ | Penggunaan `class_weight='balanced'` di semua model `LinearSVC` (`src/train.py`). |
| SQb | Peningkatan Kinerja | ✅ | Augmentasi teks (synonyms) di `src/train.py` dan tuning `ngram_range=(1,2)` pada model intent. |
| SQc | Evaluasi Data Uji (Metrik) | ✅ | `notebooks/evaluasi_model.ipynb` menjalankan Stratified 5-Fold CV dengan metrik F1-Macro. |
| SQd | Model Tambahan (Prediksi) | ✅ | Model Prediksi Perpanjangan Sewa di `src/train_prediksi.py` (Metrik F1 0.83). |
| SQe | Sistem RAG Lengkap | ✅ | Menggunakan ChromaDB (VectorDB), Sentence-Transformers (Embed), dan Gemini (Generator). |
| SQf | Klasifikasi Intent (min 4) | ✅ | 5 Intent: `info_kos`, `laporan`, `tagihan`, `hubungi_pemilik`, `luar_konteks` (`data/intent.csv`). |
| SQg | Prompt Terstruktur | ✅ | Prompt template dengan persona "Alhamra AI" dan aturan grounding di `src/rag/engine.py`. |
| SQh | Penolakan Luar Konteks | ✅ | Logic penolakan di `src/rag/engine.py` (baris 32) dan tabel uji di `README.md`. |
| SQi | Kontrak API di Awal | ✅ | `docs/api-contract.md` dibuat sebelum pengembangan fitur serving model. |
| SQj | Penanganan Kegagalan | ✅ | Global Exception Handler di `src/main.py` memberikan respons JSON error yang seragam. |
| SQk | Kanal WA / Telegram | ✅ | Webhook Telegram di `src/main.py` (`POST /api/v1/webhook_telegram`); `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` di env; endpoint siap dipasang via `setWebhook`. |
| SQl | Dokumentasi API (Swagger) | ✅ | Tersedia otomatis via FastAPI di `/docs`. |

---
**Status Akhir: 19/19 Kriteria Terpenuhi.**
Audit dilakukan pada: 28 November 2026.
