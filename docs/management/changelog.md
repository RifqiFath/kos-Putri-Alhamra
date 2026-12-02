# Changelog - Alhamra AI

Catatan perubahan signifikan dalam pengembangan arsitektur dan kode proyek.

## [1.0.0] - 2026-11-21
### Added
- Inisialisasi struktur proyek (`notebooks/`, `data/`, `src/`, `models/`, `tests/`, `docs/`).
- Pembuatan modul dasar `src/preprocess.py` untuk pembersihan dan normalisasi teks.
- Dokumentasi kontrak API awal di `docs/api-contract.md`.
- Pembuatan diagram arsitektur & panduan terstruktur di `docs/ai-architecture/`.
- Penambahan file manajemen proyek (`docs/management/agents.md`, `plan.md`, `changelog.md`).

## [1.0.4] - 2026-11-25

### Added
- Implementasi FastAPI Serving (Milestone 4 parsial): `src/main.py` dan `src/schemas.py`.
- Endpoint: `GET /health`, `POST /api/v1/laporan`, `POST /api/v1/intent`.
- Validasi API Key (`X-API-Key`) dan error handling seragam sesuai kontrak.
- Dukungan CORS via variabel lingkungan `ALLOWED_ORIGINS`.

## [1.0.3] - 2026-11-25

## [1.0.7] - 2026-11-25

### Added
- **Milestone 5**: `src/train_prediksi.py` + `data/hunian_dummy.csv` (30 kontrak dummy) — model LogisticRegression dengan ColumnTransformer (imputasi, OneHotEncoder, scaling). Metrik: F1 macro 0.83, Recall macro 0.83 → `models/prediksi_metadata.json`.
- Endpoint `POST /api/v1/prediksi` di `src/main.py` (skor risiko + label rendah/sedang/tinggi).
- Skema `PrediksiRequest`/`PrediksiResponse` di `src/schemas.py`.
- Unit test prediksi di `tests/test_api.py` (total 7 tes, semua lulus).

### Changed
- `README.md` dibuat lengkap (struktur, instalasi, endpoint, curl, Docker, status milestone).

## [1.1.0] - 2026-11-27

### Added
- **Evaluasi Model**: Notebook `notebooks/evaluasi_model.ipynb` untuk validasi performa dengan Cross-Validation 5-fold.
- **Model Upgrade**: Migrasi dari `LogisticRegression` ke `CalibratedClassifierCV(LinearSVC(class_weight='balanced'))` untuk stabilitas performa pada dataset kecil/imbalanced.
- **Sinkronisasi FAQ**: Update `data/faq.json` sesuai informasi nyata di `fondasi/info-faq.txt`.

### Changed
- `src/train.py`: Implementasi 5-fold cross-validation dan logging metrik rata-rata+std ke `metadata.json`.
- `src/main.py`: Preprocessor dinonaktifkan stemmer/stopword removal agar tidak merusak fitur teks.

## [1.0.9] - 2026-11-27

### Added
- Penambahan kategori baru **`kebersihan`** (untuk kasus dapur bersama, kamar mandi umum, sampah lorong).
- Tambahkan teks dummy tambahan: keributan (`lainnya`), kebersihan (`kebersihan`).
- Update `README.md` dan `src/schemas.py` dengan kategori baru.

### Changed
- `data/laporan_dummy.csv`: baris 31 "Wifi kos lemot banget" → `listrik` (tidak menambah banyak kategori).
- `docs/api-contract.md`: update enum `kategori` (`air|listrik|furnitur|kebersihan|lainnya`).
- `src/train.py`: `extra_laporan` ditambahkan (total 7 data tambahan).
- Model dilatih ulang: metrik F1 macro (kategori 0.74, urgensi 0.52, intent 0.67).

## [1.2.0] - 2026-11-28

### Added
- **Integrasi Data Operasional Rifqi** (`data-dari-rifqi/`):
  - `laporan_operasional_dummy.csv` (464 baris operasional) digunakan untuk augmentasi distribusi kelas & volume di `src/train.py` & `notebooks/evaluasi_model.ipynb`.
  - `hunian_dummy.csv` (210 baris) digunakan langsung oleh `src/train_prediksi.py`.
- Notebook evaluasi diperbarui: load `data-dari-rifqi`, sintesis teks per kategori, cross-validation per target, intent.
- `src/train_prediksi.py` migrasi dari LogisticRegression ke `CalibratedClassifierCV(LinearSVC(class_weight='balanced'))` dengan ColumnTransformer + imputer + OneHotEncoder.

### Changed
- **F1-Score (5-fold CV) Kategori & Urgensi**:
  - Kategori: 0.9530 (+/- 0.0080)
  - Urgensi: 0.8962 (+/- 0.0146)
  - Intent: 0.6589 (+/- 0.1459) (menunggu data operasional intent dari DS)
- **Model Prediksi**: F1 macro 0.8325, Recall macro 0.8333 pada data Rifqi.

## [1.0.6] - 2026-11-25

### Added
- Rate‑limit middleware sederhana (10 request / menit per IP) via `app.middleware("http")`.
- Logging struktured (level INFO, format `%(asctime)s | %(levelname)s | %(name)s | %(message)s`).
- Unit test API: `tests/test_api.py` (health, laporan, intent, auth, input kosong).
- RAG engine lazy‑load dengan fallback warning bila `google.generativeai` tidak tersedia.

### Changed
- `src/main.py`: rate‑limit & logging ditambah sebelum endpoint; endpoint `/api/v1/intent` dire‑register ulang untuk memastikan route terdaftar.
- `tests/test_api.py` kini lulus penuh (6 passed).

## [1.0.5] - 2026-11-25

### Added
- Dockerfile untuk FastAPI (`Dockerfile`) — port 8000, python 3.12-slim, install requirements.txt.
- Update `.env.example` dengan variabel baru: `GOOGLE_API_KEY`, `AI_API_KEY`, `ALLOWED_ORIGINS`, `AI_AMBANG_KEYAKINAN`.

### Changed
- Update `docs/express-integration.md` tetap sinkron dengan kontrak RAG/chat terbaru.

## [1.0.4] - 2026-11-25

### Added
- Implementasi FastAPI Serving (Milestone 4 parsial): `src/main.py`, `src/schemas.py`, `src/rag/engine.py`.
- Endpoint `/health`, `/api/v1/laporan`, `/api/v1/intent`, `/api/v1/chat`.
- Modul RAG dengan ChromaDB + sentence-transformers (placeholder model) dan generator Gemini API.
- Dukungan validasi API Key (`X-API-Key`) dan error handling seragam.

### Changed
- `src/preprocess.py`: `get_tfidf_vectorizer` menggunakan `token_pattern` (tidak lambda) agar artefak bisa disimpan via joblib.
- Tambahkan `data/faq.json` dan `src/rag/vectorstore.py` untuk penyimpanan dokumen FAQ ke ChromaDB.
- Tambahkan `src/rag/engine.py` yang mengintegrasikan ChromaDB retrieval dan prompt engineering ke model Gemini.

## [1.0.3] - 2026-11-25

### Added
- Implementasi lengkap `src/preprocess.py`: pembersihan teks, normalisasi slang (`NORM_MAP`), stopword removal opsional, integrasi Sastrawi, dan helper `get_tfidf_vectorizer` untuk pipeline scikit-learn.
- Dataset dummy awal: `data/laporan_dummy.csv` (100 baris, kategori & urgensi) dan `data/intent_dummy.csv` (75 baris, 5 intent).
- Uji unit preprocess: `tests/test_preprocess.py`.

### Changed
- `docs/management/plan.md`: Milestone 1 ditandai selesai, Milestone 2 masuk tahap berjalan.

## [1.0.1] - 2026-11-21

### Changed
- Penanggung jawab Model Prediksi (Perpanjangan Sewa) dikoreksi: Fidi (AE) sebagai penanggung jawab, Rifqi (DS) sebagai data support. (Mengikuti Project Plan.)
- Data Riwayat Hunian ditetapkan berasal dari dataset dummy tim (Rifqi), bukan data riwayat nyata. (Mengikuti Project Plan.)
- `agents.md` dan `plan.md` diperbarui sesuai keputusan sinkronisasi PRD vs Project Plan.
- `docs/api-contract.md` ditambah endpoint `POST /api/v1/prediksi` (input riwayat hunian, output skor risiko + label risiko).
- Penambahan `/health` ke `docs/api-contract.md`.
- Pembuatan `docs/express-integration.md` untuk panduan alur panggil AI dari Express.
- Update `.env.example` dengan `AI_SERVICE_URL`.
