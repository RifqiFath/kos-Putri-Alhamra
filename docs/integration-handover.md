# Panduan Integrasi Cepat (Quickstart) - Alhamra AI

Integrasi microservice AI ke sistem web aplikasi Anda:

## 1. Akses API
- **Base URL**: `https://alhamra-ai.thankfulriver-6acc05f6.indonesiacentral.azurecontainerapps.io`
- **Auth**: Sertakan Header `X-API-Key: <AI_API_KEY>` (atau gunakan tombol **Authorize** + contoh payload Bahasa Indonesia yang sudah tersedia di Swagger `/docs`).

## 2. Endpoint Utama

### Laporan Kerusakan
`POST /api/v1/laporan`
- Request: `{"teks": "kran air bocor"}`
- Response: `{"kategori": "air", "urgensi": "tinggi", "keyakinan": 0.95, "perlu_ditinjau": false}`

### Chatbot (RAG - Two-Step)
`POST /api/v1/intent`
- Request: `{"teks": "Berapa harga kamar?"}`
- Response: `{"intent": "info_kos", "keyakinan": 0.93, "perlu_klarifikasi": false}`
- **Logika Percabangan**:
  - Jika `intent == "info_kos"`: lanjut `POST /api/v1/chat`
  - Jika `intent == "laporan"`: balas "Silakan buat laporan di menu Laporan ya!"
  - Jika `intent == "luar_konteks"`: balas "Maaf, saya hanya bisa menjawab seputar kos."

### Chatbot (RAG) - Detail
`POST /api/v1/chat`
- Request: `{"pesan": "Apakah boleh bawa kucing?", "riwayat": []}`
- Response: `{"jawaban": "Maaf, di Kos Putri Alhamra penghuni dilarang membawa hewan peliharaan.", "sumber": ["faq_8"], "ditolak": false}`
- **Pertahanan 3 Lapis Luar Konteks (WP8.1)**:
  1. **Lapisan 1 (Filter Intent)**: `POST /api/v1/chat` menjalankan intent classifier terlebih dahulu; jika `intent == "luar_konteks"` dengan keyakinan `>= AI_AMBANG_KEYAKINAN` (`0.7`), langsung menolak (`ditolak: true`, `sumber: []`) tanpa memanggil RAG/Gemini.
  2. **Lapisan 2 (Hybrid Retrieval + Threshold)**: Jika jarak hybrid (`RAG_MAX_DISTANCE`, default `0.65`) terlampaui, permintaan ditolak tanpa memanggil LLM.
  3. **Lapisan 3 (Prompt Grounding + Fallback WhatsApp)**: Prompt Gemini membatasi jawaban hanya pada konteks (beserta maks. 4 pesan `riwayat` terakhir) dan seluruh penolakan menyertakan tautan WhatsApp Pak Yusuf (`https://wa.me/6281371958826?text=...`).

### Prediksi Perpanjangan Sewa
`POST /api/v1/prediksi`
- Request: `"penghuni": [{ "id": "P001", "durasi_hunian": 8, "telat_bayar": 2, "total_keluhan": 4, "sisa_hari_kontrak": 45, "tipe_kamar": "AC", "harga_sewa": 1300000, "jumlah_perpanjangan_sebelumnya": 1 }]`
- Response: `"hasil": [{ "id": "P001", "skor_risiko": 0.72, "risiko": "tinggi", "perlu_ditinjau": true, "data_lengkap": true }], "versi_model": "prediksi-v2"`
- **Catatan**: Field wajib (`durasi_hunian`, `telat_bayar`, `total_keluhan`, `sisa_hari_kontrak`) jika `null` → `risiko: "data_kurang"`.

## 3. Deployment (Cara Online-kan Service)
1. **Docker**: Pastikan `Dockerfile` tersedia di root.
2. **Platform (Rekomendasi)**: 
   - **Render.com**: Hubungkan repo GitHub, pilih Docker, set `AI_API_KEY`.
   - **Hugging Face Spaces**: Pilih Docker (FastAPI template).
3. **Variabel Lingkungan (.env)**:
   - `AI_API_KEY`: Kunci untuk auth (`X-API-Key`). Kosongkan saat dev lokal tanpa auth.
   - `GOOGLE_API_KEY`: Untuk fitur chatbot RAG (Gemini).
   - `GEMINI_MODEL`: `gemini-3.5-flash-lite` (default; jangan gunakan `gemini-2.5-flash` karena 404 pada API key baru).
   - `RAG_MAX_DISTANCE`: `0.65` (default ambang jarak Hybrid Retrieval).
   - `GEMINI_TIMEOUT`: `15` (default timeout panggilan Gemini dalam detik; menghasilkan `504 LAYANAN_AI_LAMBAT` bila terlampaui).
   - `AI_AMBANG_KEYAKINAN`: `0.7` (default).
4. **Variabel Azure Container Apps (Lengkap + Kanal Opsional)**:
   - `ALLOWED_ORIGINS=https://<frontend-domain>.vercel.app`
   - `RATE_LIMIT_COUNT=10`
   - `RATE_LIMIT_WINDOW=60`
   - `GEMINI_MODEL=gemini-3.5-flash-lite`
   - `RAG_MAX_DISTANCE=0.65`
   - `GEMINI_TIMEOUT=15`
   - `WEB_APP_URL=https://<frontend-domain>.vercel.app` *(opsional, tautan dashboard pada balasan bot kanal)*
   - `TELEGRAM_BOT_TOKEN=<from-botfather>`
   - `TELEGRAM_CHAT_ID=<owner-chat-id>` *(opsional; fallback bila `chat_id` webhook kosong)*
   - WhatsApp Cloud API *(opsional)*: `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_API_VERSION=v21.0`

## 4. Test Integrasi Lokal (Cek Service Aktif)
Jalankan di server lokal Anda:
```bash
uvicorn src.main:app --port 8000
```
Lalu tes koneksi:
```bash
curl -X GET http://localhost:8000/health
```
