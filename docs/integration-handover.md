# Panduan Integrasi Cepat (Quickstart) - Alhamra AI

Integrasi microservice AI ke sistem web aplikasi Anda:

## 1. Akses API
- **Base URL**: `https://<your-service-url>`
- **Auth**: Sertakan Header `X-API-Key: <AI_API_KEY>`

## 2. Endpoint Utama

### Laporan Kerusakan
`POST /api/v1/laporan`
- Request: `{"teks": "kran air bocor"}`
- Response: `{"kategori": "air", "urgensi": "tinggi", "keyakinan": 0.95, "perlu_ditinjau": false}`

### Chatbot (RAG)
`POST /api/v1/chat`
- Request: `{"pesan": "Apakah boleh bawa kucing?", "riwayat": []}`
- Response: `{"jawaban": "Boleh, asal tetap menjaga kebersihan.", "sumber": ["faq#1"], "ditolak": false}`

---

## 3. Deployment (Cara Online-kan Service)
1. **Docker**: Pastikan `Dockerfile` tersedia di root.
2. **Platform (Rekomendasi)**: 
   - **Render.com**: Hubungkan repo GitHub, pilih Docker, set `AI_API_KEY`.
   - **Hugging Face Spaces**: Pilih Docker (FastAPI template).
3. **Variabel Lingkungan (.env)**:
   - `AI_API_KEY`: Kunci untuk auth.
   - `GOOGLE_API_KEY`: Untuk fitur chatbot (Gemini).
   - `AI_AMBANG_KEYAKINAN`: `0.7` (default).

## 4. Test Integrasi Lokal (Cek Service Aktif)
Jalankan di server lokal Anda:
```bash
uvicorn src.main:app --port 8000
```
Lalu tes koneksi:
```bash
curl -X GET http://localhost:8000/health
```
