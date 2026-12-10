# Rencana Pengujian (Test Plan) - Alhamra AI

Dokumen ini berisi checklist pengujian mandiri untuk memastikan API AI stabil sebelum integrasi dengan backend.

## 1. Lingkungan Pengujian
- **Server**: Jalankan `uvicorn src.main:app --reload`.
- **Tool**: Swagger UI (`http://localhost:8000/docs`) atau Postman.
- **Data**: Data dummy yang ada di folder `data/` dan data tes tambahan.

## 2. Checklist Pengujian (Mandiri)

### A. Fungsionalitas API (Sesuai Kontrak)
- [ ] `/health` (GET): Respon `200` dengan timestamp valid.
- [ ] `/api/v1/laporan` (POST):
    - [ ] Input teks valid -> Respon `200` (kategori, urgensi, versi_model).
    - [ ] Input teks kosong -> Respon `400` (INPUT_TIDAK_VALID).
- [ ] `/api/v1/intent` (POST):
    - [ ] Input teks valid -> Respon `200` (intent yang tepat).
    - [ ] Input teks kosong -> Respon `400` (INPUT_TIDAK_VALID).
- [ ] `/api/v1/chat` (POST):
    - [ ] Input pertanyaan valid -> Respon `200` (jawaban berdasarkan konteks).
    - [ ] Input pertanyaan di luar konteks -> Respon `200` dengan `ditolak: true`.

### B. Keamanan & Rate Limit
- [ ] Akses endpoint tanpa header `X-API-Key` -> Respon `401`.
- [ ] Akses dengan `X-API-Key` salah -> Respon `401`.
- [ ] Request spam (lebih dari 10 per menit dari IP yang sama) -> Respon `429` (KUOTA_HABIS).

### C. Ketahanan (Failure Testing)
- [ ] Matikan koneksi internet (uji RAG gagal) -> Respon `502` atau `503`.
- [ ] Input teks sangat panjang (5000+ karakter) -> Pastikan tidak crash.

## 3. Matriks Akurasi (Diisi saat pengujian)
| Model | Tes Data Baru | F1-Macro | Catatan |
|-------|---------------|----------|---------|
| Laporan | 10 sampel | ... | |
| Intent | 10 sampel | ... | |
| Prediksi| 10 sampel | ... | |
