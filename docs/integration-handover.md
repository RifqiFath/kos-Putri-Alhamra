# Panduan Integrasi Cepat (Quickstart) - Alhamra AI

Integrasi microservice AI ke sistem web aplikasi Anda:

## 1. Akses API
- **Base URL**: `https://alhamra-ai.thankfulriver-6acc05f6.indonesiacentral.azurecontainerapps.io`
- **Auth**: Sertakan Header `X-API-Key: <AI_API_KEY>`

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
- Response: `{"jawaban": "Boleh, asal tetap menjaga kebersihan.", "sumber": ["faq#1"], "ditolak": false}`

### Prediksi Perpanjangan Sewa
`POST /api/v1/prediksi`
- Request: `"penghuni": [{ "id": "P001", "durasi_hunian": 8, "telat_bayar": 2, "total_keluhan": 4, "sisa_hari_kontrak": 45, "tipe_kamar": "AC", "harga_sewa": 1200000, "jumlah_perpanjangan_sebelumnya": 1 }]`
- Response: `"hasil": [{ "id": "P001", "skor_risiko": 0.72, "risiko": "tinggi", "perlu_ditinjau": true, "data_lengkap": true }], "versi_model": "prediksi-v1"`
- **Catatan**: Field wajib (`durasi_hunian`, `telat_bayar`, `total_keluhan`, `sisa_hari_kontrak`) jika `null` → `risiko: "data_kurang"`.

## 3. Deployment (Cara Online-kan Service)
1. **Docker**: Pastikan `Dockerfile` tersedia di root.
2. **Platform (Rekomendasi)**: 
   - **Render.com**: Hubungkan repo GitHub, pilih Docker, set `AI_API_KEY`.
   - **Hugging Face Spaces**: Pilih Docker (FastAPI template).
3. **Variabel Lingkungan (.env)**:
   - `AI_API_KEY`: Kunci untuk auth.
   - `GOOGLE_API_KEY`: Untuk fitur chatbot (Gemini).
   - `AI_AMBANG_KEYAKINAN`: `0.7` (default).
4. **Variabel Azure Container Apps**:
   - `ALLOWED_ORIGINS=https://<frontend-domain>.vercel.app`
   - `RATE_LIMIT_COUNT=10`
   - `RATE_LIMIT_WINDOW=60`
   - `TELEGRAM_BOT_TOKEN=<from-botfather>`
   - `TELEGRAM_CHAT_ID=<owner-chat-id>`

## 4. Test Integrasi Lokal (Cek Service Aktif)
Jalankan di server lokal Anda:
```bash
uvicorn src.main:app --port 8000
```
Lalu tes koneksi:
```bash
curl -X GET http://localhost:8000/health
```
