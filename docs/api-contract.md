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
- Request: `{ "penghuni": [ { "id": "string", "durasi_hunian": 12, "telat_bayar": 2, "total_keluhan": 5, "sisa_hari_kontrak": 30, "rata_hari_telat": 3.5, "rata_hari_penyelesaian": 2.5, "tipe_kamar": "AC", "harga_sewa": 1200000, "jumlah_perpanjangan_sebelumnya": 1 } ] }`
- Response:
  ```json
  {
    "hasil": [
      {
        "id": "string",
        "skor_risiko": 0.85,
        "risiko": "rendah|sedang|tinggi|data_kurang",
        "perlu_ditinjau": true,
        "data_lengkap": true
      }
    ],
    "versi_model": "prediksi-v1"
  }
  ```
- **Catatan**: Field wajib (`durasi_hunian`, `telat_bayar`, `total_keluhan`, `sisa_hari_kontrak`) jika `null` → item dikembalikan dengan `risiko: "data_kurang"`, `skor_risiko: null`, `data_lengkap: false`. Maksimal 100 penghuni per request.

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

## 6. Webhook Telegram (SQk)
`POST /api/v1/webhook_telegram`
- Request: Telegram Update object `{ "update_id": 123, "message": { "chat": { "id": 42 }, "text": "Halo" } }`
- Response: `{ "ok": true, "balasan": "string" }`
- **Catatan**: Balasan dikirim kembali via `sendMessage` API Telegram. Butuh `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_CHAT_ID` di env.

## Kode Error
- `400`: `INPUT_TIDAK_VALID`
- `401`: `KUNCI_TIDAK_VALID`
- `429`: `KUOTA_HABIS`
- `502`: `LAYANAN_AI_GAGAL`
- `503`: `TELEGRAM_TIDAK_KONFIGURASI` (webhook, jika token/chat id belum diset)
- `503`: `LAYANAN_AI_GAGAL` (model belum dimuat / RAG belum aktif)
