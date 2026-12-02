# Project Plan & Roadmap - Alhamra AI

Roadmap pengembangan model AI dari 0 hingga siap diintegrasikan ke web eksternal.

## Milestone & Status

- [x] **Milestone 0: Persiapan & Arsitektur** *(Selesai)*
  - Struktur folder, gitignore, requirements, draf kontrak API, dan diagram arsitektur.
- [x] **Milestone 1: Preprocessing & Data Pipeline** *(Selesai)*
  - Modul pembersihan teks, normalisasi kata tidak baku, integrasi Sastrawi, dan dataset dummy awal tersedia.
- [x] **Milestone 2: Pelatihan Model Klasifikasi** *(Selesai — evaluasi awal pada dummy data)*
  - Model Laporan (Kategori & Urgensi) dan Model Intent (5 Intent) menggunakan `LinearSVC` + `CalibratedClassifierCV`. Evaluasi F1-Score dicatat di `models/metadata.json` (5-fold CV, mean ± std). Notebook evaluasi: `notebooks/evaluasi_model.ipynb`.
- [x] **Milestone 3: Chatbot RAG & Filter** *(Selesai — ChromaDB + Gemini API, endpoint /api/v1/chat aktif)*
- [x] **Milestone 4: Serving FastAPI & Integrasi** *(Selesai)*
  - Endpoint `/health`, `/api/v1/laporan`, `/api/v1/intent`, `/api/v1/chat`, `/api/v1/prediksi` aktif; Dockerfile & README siap.
- [x] **Milestone 5: Model Prediksi Perpanjangan Sewa** *(Selesai)*
  - `src/train_prediksi.py` + data operasional Rifqi (`data-dari-rifqi/hunian_dummy.csv`); pipeline ColumnTransformer + LinearSVC_Calibrated; F1 macro 0.8325, Recall 0.8333.

## Keputusan Kunci (Sinkronisasi PRD vs Project Plan)

- **Penanggung jawab Model Prediksi**: Fidi (AE) sebagai penanggung jawab, Rifqi (DS) sebagai data support. (Mengikuti Project Plan.)
- **Data Riwayat Hunian**: berasal dari dataset dummy yang disiapkan tim (Rifqi), bukan data riwayat hunian nyata. (Mengikuti Project Plan.)
- **Sentiment model**: opsional/backup, dikerjakan hanya bila waktu cukup.
