# Panduan Integrasi Express.js ke Layanan AI

Dokumen ini menjelaskan bagaimana Backend Utama (Express) berinteraksi dengan Microservice AI (FastAPI).

## 1. Konfigurasi Environment (Express)
Pastikan Express memiliki variabel berikut:
- `AI_SERVICE_URL`: URL FastAPI (misal: `https://alhamra-ai.up.railway.app`)
- `AI_API_KEY`: Key yang dikirim di header `X-API-Key`.

## 2. Pemetaan Fitur

### A. Pelaporan Kerusakan
1. User kirim laporan ke Express.
2. Express simpan laporan (status: `pending`).
3. Express kirim teks laporan ke `POST ${AI_SERVICE_URL}/api/v1/laporan`.
4. Express update laporan dengan `kategori`, `urgensi`, dan `perlu_ditinjau` dari AI.

### B. Chatbot Pintar (Two-Step Verification)
1. User kirim pesan ke Express.
2. **Step 1 (Intent)**: Express panggil `POST ${AI_SERVICE_URL}/api/v1/intent`.
3. **Logika Percabangan**:
   - Jika `intent == "info_kos"`: Express lanjut **Step 2** panggil `POST ${AI_SERVICE_URL}/api/v1/chat`.
   - Jika `intent == "laporan"`: Express balas "Silakan buat laporan di menu Laporan ya!".
   - Jika `intent == "luar_konteks"`: Express balas "Maaf, saya hanya bisa menjawab seputar kos."
4. Express simpan riwayat chat ke database.

### C. Prediksi Perpanjangan Sewa
1. Pemilik buka dashboard.
2. Express hitung data agregat penghuni:
   - `durasi_hunian`: (Hari ini - Tanggal Masuk) dalam bulan.
   - `telat_bayar`: Hitung jumlah transaksi status `telat` di DB.
   - `total_keluhan`: Hitung jumlah laporan dari penghuni tersebut.
   - `sisa_hari_kontrak`: (Tanggal Selesai - Hari ini).
3. Express panggil `POST ${AI_SERVICE_URL}/api/v1/prediksi` dengan data di atas.
4. Express tampilkan skor risiko (0-1) di UI.

---
**Catatan**: Semua panggilan ke AI harus di dalam blok `try-catch`. Jika AI gagal (`502`), Express harus memberikan nilai default (misal: urgensi="sedang", intent="hubungi_pemilik").
