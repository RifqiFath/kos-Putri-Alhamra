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
    "versi_model": "laporan-v2-svc",
    "alasan": "Terdeteksi kata kunci dominan: 'stop', 'kontak', 'korslet' → kategori Listrik (95%), urgensi Tinggi (92%)."
  }
  ```
- **Catatan**:
  - `keyakinan` adalah rata-rata `(kat_conf + urg_conf) / 2`, sedangkan `perlu_ditinjau` bernilai `true` apabila `min(kat_conf, urg_conf) < AI_AMBANG_KEYAKINAN` (`0.70`) agar prediksi yang ragu pada salah satu target tetap ditinjau manusia.
  - Field `alasan` bersifat opsional/*backward-compatible* (ringkas ≤ 220 karakter) yang menjelaskan kata kunci dominan penyebab klasifikasi.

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
        "data_lengkap": true,
        "faktor_risiko": [
          "Telat bayar 2x (rata-rata 4 hari)",
          "5 keluhan (selesai ~2 hari)",
          "Sisa kontrak 30 hari lagi"
        ]
      }
    ],
    "versi_model": "prediksi-v2"
  }
  ```
- **Catatan**:
  - Field wajib (`durasi_hunian`, `telat_bayar`, `total_keluhan`, `sisa_hari_kontrak`) jika `null` → item dikembalikan dengan `risiko: "data_kurang"`, `skor_risiko: null`, `data_lengkap: false`, `faktor_risiko: ["Data riwayat hunian belum lengkap"]`. Maksimal 100 penghuni per request.
  - Field `faktor_risiko` (maksimal 3 poin singkat berbasis fitur perilaku penghuni) bersifat opsional/*backward-compatible* untuk menjelaskan alasan skor risiko kepada pemilik kos.
  - Nilai `tipe_kamar` dinormalisasi otomatis di dalam pipeline inferensi (`"Non-AC"` → `"NonAC"`, `"Non-AC Berdua"` → `"NonAC Berdua"`, `"AC Sendiri"` → `"AC"`).
  - Field opsional kompatibilitas masa depan (`skema_harga` default `"lama"`, `periode_bayar_bulan` default `1`, `tambah_ac` default `0`) diterima oleh skema request tanpa merusak payload 9 fitur inti; model produksi `prediksi-v2` tetap menggunakan 9 fitur inti + 3 fitur rasio turunan.

## 4. Chatbot RAG & Evaluasi Model

`POST /api/v1/chat`
- Request: `{ "pesan": "string", "riwayat": [], "konteks_dinamis": "string (opsional, maks 1500 karakter)" }`
- Response:
  ```json
  {
    "jawaban": "string",
    "sumber": ["faq_1"],
    "ditolak": false
  }
  ```
- **Dynamic Live-Data RAG (`konteks_dinamis`)**:
  - Field opsional *backward-compatible* untuk menyisipkan konteks non-PII *real-time* dari PostgreSQL (misalnya daftar kamar kosong terkini yang disuntikkan oleh Backend Express `POST /api/v1/chat` saat pesan menanyakan ketersediaan kamar).
  - Bila `konteks_dinamis` non-kosong, AI Service otomatis melewati TTL response cache dan menempatkan blok `DATA REAL-TIME KOS (LIVE DATABASE)` sebelum `KONTEKS` FAQ agar jawaban ketersediaan kamar selalu aktual dan bebas *stale cache*.
- **RAG Engine (Pertahanan 3 Lapis — WP8.1) & Routing Intent Aman**:
  1. **Lapisan 1 (Intent Filter & Safe Action Routing)**:
     - *Guard prompt injection* dan intent `luar_konteks` (`keyakinan >= AI_AMBANG_KEYAKINAN`) langsung ditolak sopan dengan tautan WhatsApp Pak Yusuf bersih (`https://wa.me/6281371958826`) tanpa memanggil ChromaDB/Gemini.
     - Pesan keluhan kerusakan nyata (`intent == "laporan"`, `keyakinan >= 0.80`, tanpa kata kunci FAQ informasional) diarahkan ke menu **Lapor Kerusakan** (`sumber: ["intent:laporan"]`, disertai ringkasan kategori/urgensi).
     - Pesan transaksi tagihan pribadi (`intent == "tagihan"`, `keyakinan >= 0.85`, mengandung frasa transaksi pribadi dan tanpa kata kunci FAQ informasional) diarahkan ke menu **Tagihan & Pembayaran** (`sumber: ["intent:tagihan"]`).
  2. **Lapisan 2 (Threshold Jarak Cosine RAG)**: Pencarian Hybrid ChromaDB (`data/faq.json`) + TF-IDF; jika `min(distances) > RAG_MAX_DISTANCE`, permintaan ditolak sebelum memanggil Gemini.
  3. **Lapisan 3 (Prompt Grounding + Fallback)**: Prompt Gemini (`google-genai` SDK) meneruskan maksimal 4 pesan terakhir dari `riwayat` dan menolak pertanyaan di luar konteks dengan tautan WhatsApp Pak Yusuf bersih (`https://wa.me/6281371958826`). Memakai timeout `GEMINI_TIMEOUT` detik serta *smart retry* hanya untuk error *transient*.

## 5. Health Check
`GET /health`
- Response (disertai header `X-Process-Time-Ms` pada setiap respons HTTP):
  ```json
  {
    "status": "ok",
    "timestamp": "ISO-8601",
    "models_loaded": true,
    "rag_ready": true,
    "faq_count": 29,
    "gemini_model": "gemini-3.5-flash-lite"
  }
  ```

## 6. Webhook Telegram (SQk)
`POST /api/v1/webhook_telegram`
- Request: Telegram Update object `{ "update_id": 123, "message": { "chat": { "id": 42 }, "text": "Halo" } }`
- Response: `{ "ok": true, "intent": "string", "balasan": "string" }` (atau `{ "ok": true, "duplikat": true }` bila `update_id` sudah pernah diproses)
- **Catatan**: Menggunakan router percakapan bersama (`src/channels/router.py`) via `run_in_threadpool` dan pengiriman balasan asinkron lewat `BackgroundTasks`. Hanya membutuhkan `TELEGRAM_BOT_TOKEN` di env; `TELEGRAM_CHAT_ID` (pemilik) dan `TELEGRAM_GUARD_CHAT_IDS` (daftar chat ID penjaga dipisah koma, opsional) dipakai sebagai target **alert darurat multi-recipient** ketika laporan terdeteksi `urgensi == "tinggi"` (mengecualikan `chat_id` pengirim agar tidak ganda). Intent non-`info_kos` tetap diproses meskipun `rag_engine` belum aktif.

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
  - Jika pesan teks valid: `{ "ok": true, "intent": "string", "balasan": "string" }` — diproses melalui router percakapan bersama (`src/channels/router.py`) via `run_in_threadpool` dan dikirim balik lewat `BackgroundTasks` ke `https://graph.facebook.com/{WHATSAPP_API_VERSION}/{WHATSAPP_PHONE_NUMBER_ID}/messages` apabila `WHATSAPP_ACCESS_TOKEN` dan `WHATSAPP_PHONE_NUMBER_ID` terisi. Bila terdeteksi laporan darurat (`urgensi == "tinggi"`), alert prioritas otomatis dikirim ke seluruh penerima Telegram (`TELEGRAM_CHAT_ID` + `TELEGRAM_GUARD_CHAT_IDS`).
  - Jika `messages[0].id` sudah pernah diproses: `{ "ok": true, "duplikat": true }`.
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
