# Kontrak API Gen AI - Kos Putri Alhamra

Base URL: `https://<deployed-url>`
Auth: Header `X-API-Key`

## 1. Klasifikasi Laporan
`POST /api/v1/laporan`
- Request: `{ "teks": "string" }`
- Response: 
  ```json
  {
    "kategori": "air|listrik|furnitur|kebersihan|lainnya",
    "urgensi": "rendah|sedang|tinggi",
    "keyakinan": 0.95,
    "perlu_ditinjau": false,
    "versi_model": "laporan-v2-svc"
  }
  ```

## 2. Klasifikasi Intent
`POST /api/v1/intent`
- Request: `{ "teks": "string" }`
- Response:
  ```json
  {
    "intent": "info_kos|laporan|tagihan|hubungi_pemilik|luar_konteks",
    "keyakinan": 0.92,
    "perlu_klarifikasi": false
  }
  ```

## 3. Prediksi Perpanjangan Sewa
`POST /api/v1/prediksi`
- Request: `{ "penghuni_id": "string", "durasi_hunian": 12, "telat_bayar": 2, "total_keluhan": 5, "sisa_hari_kontrak": 30 }`
- Response:
  ```json
  {
    "penghuni_id": "string",
    "skor_risiko": 0.85,
    "risiko": "rendah|sedang|tinggi",
    "perlu_ditinjau": true,
    "versi_model": "prediksi-v1"
  }
  ```

## 4. Chatbot RAG & Evaluasi Model

`POST /api/v1/chat`
- Request: `{ "pesan": "string", "riwayat": [] }`
- Response:
  ```json
  {
    "jawaban": "string",
    "sumber": ["faq#X"],
    "ditolak": bool
  }
  ```
- **RAG Engine**: Menggunakan ChromaDB untuk pencarian dokumen FAQ dan generator API Gemini (fallback jika `google.generativeai` tidak tersedia).

## 5. Health Check
`GET /health`
- Response: `{ "status": "ok", "timestamp": "ISO-8601" }`

## Kode Error
- `400`: `INPUT_TIDAK_VALID`
- `401`: `KUNCI_TIDAK_VALID`
- `429`: `KUOTA_HABIS`
- `502`: `LAYANAN_AI_GAGAL`
