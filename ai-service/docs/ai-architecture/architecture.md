# AI Architecture - Alhamra AI

Arsitektur sistem AI untuk Kos Putri Alhamra menggunakan pendekatan modular dengan FastAPI sebagai gateway utama.

## 1. Komponen Utama
- **FastAPI Service**: Menangani request dari backend Express dan meneruskan ke model yang relevan.
- **Preprocessing Pipeline**: Menggunakan `src/preprocess.py` untuk normalisasi teks sebelum klasifikasi.
- **Model Laporan (Classification)**: `LinearSVC` + `CalibratedClassifierCV` (Sklearn) untuk memprediksi kategori & urgensi (F1-macro divalidasi 5-fold CV).
- **Model Intent (Classification)**: `LinearSVC` + `CalibratedClassifierCV` (Sklearn) untuk mendeteksi intent pengguna.
- **RAG Engine**: ChromaDB + Gemini/LLM API untuk menjawab pertanyaan seputar kos.

## 2. Alur Data
1. Pengguna mengirim pesan via Web/WhatsApp.
2. Backend Express memanggil FastAPI `/api/v1/intent`.
3. Jika intent = `laporan`, diarahkan ke `/api/v1/laporan`.
4. Jika intent = `info_kos`, diarahkan ke `/api/v1/chat` (RAG).
5. Hasil dikembalikan ke pengguna.

## 3. Deployment
- **Platform**: Hugging Face Spaces / Render.
- **Database**: Database utama dikelola tim Full-Stack; AI hanya memiliki Vector DB (ChromaDB) lokal di space tersebut.
