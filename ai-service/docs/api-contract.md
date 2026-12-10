# Kontrak API Gen AI - Kos Putri Alhamra

Base URL: `https://<deployed-url>`
Auth: Header `X-API-Key` (pada endpoint inferensi `/api/v1/laporan`, `/api/v1/intent`, `/api/v1/prediksi`, `/api/v1/chat`)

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
    "versi_model": "prediksi-v2"
  }
  ```
- **Catatan**:
  - Field wajib (`durasi_hunian`, `telat_bayar`, `total_keluhan`, `sisa_hari_kontrak`) jika `null` → item dikembalikan dengan `risiko: "data_kurang"`, `skor_risiko: null`, `data_lengkap: false`. Maksimal 100 penghuni per request.
  - Nilai `tipe_kamar` dinormalisasi otomatis di dalam pipeline inferensi (`"Non-AC"` → `"NonAC"`, `"Non-AC Berdua"` → `"NonAC Berdua"`, `"AC Sendiri"` → `"AC"`).
  - Field opsional kompatibilitas masa depan (`skema_harga` default `"lama"`, `periode_bayar_bulan` default `1`, `tambah_ac` default `0`) diterima oleh skema request tanpa merusak payload 9 fitur inti; model produksi `prediksi-v2` tetap menggunakan 9 fitur inti + 3 fitur rasio turunan.

## 4. Chatbot RAG & Evaluasi Model

`POST /api/v1/chat`
- Request: `{ "pesan": "string", "riwayat": [] }`
- Response:
  ```json
  {
    "jawaban": "string",
    "sumber": ["faq_1"],
    "ditolak": false
  }
  ```
- **RAG Engine (Pertahanan 3 Lapis — WP8.1)**:
  1. **Lapisan 1 (Intent Filter)**: Jika `intent_vec` & `intent_clf` memprediksi `luar_konteks` dengan `keyakinan >= AI_AMBANG_KEYAKINAN`, permintaan langsung ditolak sopan dengan tautan WhatsApp Pak Yusuf tanpa memanggil ChromaDB/Gemini.
  2. **Lapisan 2 (Threshold Jarak Cosine RAG)**: Pencarian ChromaDB (`data/faq.json`); jika `min(distances) > RAG_MAX_DISTANCE`, permintaan ditolak sebelum memanggil Gemini.
  3. **Lapisan 3 (Prompt Grounding + Fallback)**: Prompt Gemini meneruskan maksimal 4 pesan terakhir dari `riwayat` dan menolak pertanyaan yang tidak ditemukan di konteks dengan tautan WhatsApp Pak Yusuf (`https://wa.me/6281371958826?text=...`). Memakai timeout `GEMINI_TIMEOUT` detik.

## 5. Health Check
`GET /health`
- Response: `{ "status": "ok", "timestamp": "ISO-8601" }`

## 6. Webhook Telegram (SQk)
`POST /api/v1/webhook_telegram`
- Request: Telegram Update object `{ "update_id": 123, "message": { "chat": { "id": 42 }, "text": "Halo" } }`
- Response: `{ "ok": true, "intent": "string", "balasan": "string" }`
- **Catatan**: Menggunakan router percakapan bersama (`src/channels/router.py`). Hanya membutuhkan `TELEGRAM_BOT_TOKEN` di env (`TELEGRAM_CHAT_ID` bersifat opsional sebagai fallback); `chat_id` diambil dinamis dari `message.chat.id` dan balasan dikirim kembali via `sendMessage` API Telegram. Intent non-`info_kos` tetap diproses meskipun `rag_engine` belum aktif.

## 7. Webhook WhatsApp Cloud API (SQk)
### Verifikasi Webhook Meta
`GET /api/v1/webhook_whatsapp`
- Query Params: `hub.mode=subscribe`, `hub.verify_token=<token>`, `hub.challenge=<challenge>`
- Response:
  - `200 text/plain`: mengembalikan nilai `hub.challenge` jika `WHATSAPP_VERIFY_TOKEN` cocok dan `hub.mode == "subscribe"`.
  - `403`: `{ "error": { "kode": "VERIFIKASI_WEBHOOK_GAGAL", "pesan": "Verify token WhatsApp tidak valid." } }`

### Penerima Pesan Masuk Meta
`POST /api/v1/webhook_whatsapp`
- Request: Payload webhook Meta Cloud API (`entry[0].changes[0].value.messages[0].text.body`).
- Response:
  - Jika pesan teks valid: `{ "ok": true, "intent": "string", "balasan": "string" }` — diproses melalui router percakapan bersama (`src/channels/router.py`) dan dikirim balik ke `https://graph.facebook.com/{WHATSAPP_API_VERSION}/{WHATSAPP_PHONE_NUMBER_ID}/messages` apabila `WHATSAPP_ACCESS_TOKEN` dan `WHATSAPP_PHONE_NUMBER_ID` terisi.
  - Jika event non-pesan (misalnya status delivery tanpa `messages`): `{ "ok": true, "diabaikan": true }`.

## Kode Error
- `400`: `INPUT_TIDAK_VALID`
- `401`: `KUNCI_TIDAK_VALID`
- `403`: `VERIFIKASI_WEBHOOK_GAGAL`
- `429`: `KUOTA_HABIS`
- `502`: `LAYANAN_AI_GAGAL`
- `503`: `TELEGRAM_TIDAK_KONFIGURASI` (webhook Telegram, jika `TELEGRAM_BOT_TOKEN` belum diset)
- `503`: `LAYANAN_AI_GAGAL` (model belum dimuat / RAG belum aktif)
- `504`: `LAYANAN_AI_LAMBAT` (timeout saat memanggil layanan AI Gemini melebihi `GEMINI_TIMEOUT`)
