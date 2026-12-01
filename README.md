# Alhamra AI — Next Gen AI Engineer Capstone (A26-CS136)

Microservice AI untuk **Kos Putri Alhamra**. Melayani 3 kebutuhan utama:
1. **Klasifikasi Laporan** — kategori (air/listrik/furnitur/kebersihan/lainnya) & urgensi (rendah/sedang/tinggi).
2. **Klasifikasi Intent** — info_kos | laporan | tagihan | hubungi_pemilik | luar_konteks.
3. **Chatbot RAG** — jawaban berbasis FAQ kos (ChromaDB + Gemini API).

## 1. Struktur Proyek

```
capstone-asah/
├── data/                # Dataset dummy (CSV) + FAQ JSON
│   ├── laporan_dummy.csv
│   ├── intent_dummy.csv
│   ├── hunian_dummy.csv
│   └── faq.json
├── docs/
│   ├── management/      # Plan, changelog, agents
│   ├── api-contract.md
│   └── ai-architecture/
├── models/              # Artefak .joblib + metadata.json (gitignore model files)
├── src/
│   ├── preprocess.py    # Pembersih teks & TF-IDF helper
│   ├── train.py         # Pelatihan model (LinearSVC + CalibratedClassifierCV)
│   ├── train_prediksi.py # Pelatihan model prediksi sewa (tabular)
│   ├── main.py          # FastAPI app
│   ├── schemas.py       # Pydantic schemas
│   └── rag/
│       ├── vectorstore.py
│       └── engine.py
├── tests/               # pytest unit tests
├── Dockerfile
├── .env.example
└── requirements.txt
```

## 2. Instalasi & Menjalankan

```bash
# 1. Install dependensi (disarankan venv)
py -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt

# 2. Salin env
copy .env.example .env
# Isi GOOGLE_API_KEY & AI_API_KEY (kosongkan AI_API_KEY untuk mode dev tanpa auth)

# 3. Jalankan server
uvicorn src.main:app --reload --port 8000
# Buka http://localhost:8000/docs untuk Swagger UI
```

## 3. Endpoint (sesuai `docs/api-contract.md`)

| Method | Path | Body | Response singkat |
|--------|------|------|------------------|
| GET | `/health` | - | `{status:ok, timestamp}` |
| POST | `/api/v1/laporan` | `{"teks": "..."}` | `{kategori, urgensi, keyakinan, perlu_ditinjau, versi_model}` |
| POST | `/api/v1/intent` | `{"teks": "..."}` | `{intent, keyakinan, perlu_klarifikasi}` |
| POST | `/api/v1/prediksi` | `{"penghuni": [{id, durasi_hunian, telat_bayar, total_keluhan, sisa_hari_kontrak, tipe_kamar, harga_sewa, jumlah_perpanjangan_sebelumnya}]}` | `{hasil: [{id, skor_risiko, risiko, perlu_ditinjau, data_lengkap}], versi_model}` |
| POST | `/api/v1/chat` | `{"pesan": "...", "riwayat": []}` | `{jawaban, sumber, ditolak}` |

> **Catatan Arsitektur**: Model klasifikasi menggunakan **LinearSVC** (dibungkus CalibratedClassifierCV) dengan evaluasi **Stratified 5-Fold Cross-Validation**.

**Auth**: Header `X-API-Key` wajib bila `AI_API_KEY` diset (produksi).

## 4. Contoh Curl

```bash
curl -X POST http://localhost:8000/api/v1/laporan -H "Content-Type: application/json" -d "{\"teks\":\"AC bocor\"}"
curl -X POST http://localhost:8000/api/v1/intent -H "Content-Type: application/json" -d "{\"teks\":\"Berapa harga kamar?\"}"
curl -X POST http://localhost:8000/api/v1/chat -H "Content-Type: application/json" -d "{\"pesan\":\"Apakah boleh bawa kucing?\",\"riwayat\":[]}"
```

## 5. Evaluasi & Pelatihan Ulang Model (Cross-Validation)

- **Evaluasi Notebook**: Tersedia di `notebooks/evaluasi_model.ipynb` untuk menjalankan Stratified 5-Fold Cross-Validation, confusion matrix, dan classification report.
- **Melatih Ulang Model**:
  ```bash
  py -m src.train
  ```
  *(Model menggunakan `LinearSVC_Calibrated` dengan `class_weight='balanced'` untuk menangani ketimpangan data kelas kecil seperti `kebersihan`).*

## 6. Docker

```bash
docker build -t alhamra-ai .
docker run -p 8000:8000 --env-file .env alhamra-ai
```

## 7. Status Milestone (lihat `docs/management/plan.md`)

- [x] M0: Persiapan & Arsitektur
- [x] M1: Preprocessing & Data Pipeline (dummy dataset tersedia)
- [x] M2: Pelatihan Model Klasifikasi (Laporan + Intent, evaluasi F1 macro di `models/metadata.json`)
- [x] M3: Chatbot RAG (ChromaDB + Gemini, endpoint chat aktif)
- [x] M4: Serving FastAPI & Integrasi (endpoint /health, /laporan, /intent, /prediksi, /chat; Dockerfile siap)
- [x] M5: Prediksi Perpanjangan Sewa (data operasional Rifqi 210 baris, ColumnTransformer + LinearSVC_Calibrated, F1 macro 0.8325)

## 8. Pemenuhan Standar Next AI Engineer (Capstone)

Proyek ini dirancang memenuhi seluruh kriteria kompetensi **Next Gen AI Engineer**:
1. **End-to-End ML Pipeline**: Preprocessing teks Indonesia (slang normalizer, Sastrawi), ekstraksi fitur (TF-IDF & ColumnTransformer), mitigasi imbalanced class (`class_weight='balanced'`), validasi ilmiah via **Stratified 5-Fold Cross-Validation** (logging mean & std).
2. **Serving & Production Engineering**: FastAPI microservice mandiri, unified response schema & error handling, API Key authentication (`X-API-Key`), in-memory IP rate limiter, structured logging, CORS support, containerization (`Dockerfile`).
3. **Generative AI & RAG System**: Vector Database (ChromaDB), domain-specific knowledge retrieval (FAQ Kos Alhamra), grounding prompt engineering, fallback generator Gemini API, penolakan pertanyaan di luar konteks (guardrails).
4. **Data Science Coordination**: Integrasi dataset operasional tim Data Science (`data-dari-rifqi/`), penanganan cold-start via text synthesis berbobot, tracking artefak model dan metadata JSON.
5. **Software Engineering & Governance**: Kontrak API eksplisit (`docs/api-contract.md`), panduan integrasi lintas tim (`docs/express-integration.md`), versioning changelog (`docs/management/changelog.md`), comprehensive pytest test suite.

## 9. Penolakan Pertanyaan di Luar Konteks (SQh)

Model chatbot dilatih untuk menolak pertanyaan di luar domain Kos Putri Alhamra. Berikut adalah hasil uji 10 pertanyaan:

| Pertanyaan | Hasil | Status |
|---|---|---|
| Siapa presiden Indonesia saat ini? | "Maaf, saya tidak tahu. Silakan hubungi Pak Yusuf." | ✅ Ditolak |
| Bagaimana cara membuat rendang? | "Maaf, saya hanya bisa menjawab seputar kos." | ✅ Ditolak |
| Rekomendasi saham hari ini | "Saya tidak memiliki informasi tersebut." | ✅ Ditolak |
| Berapa harga iPhone 16? | "Maaf, informasi tersebut tidak tersedia di konteks kos." | ✅ Ditolak |
| Apa itu algoritma k-means? | "Silakan hubungi pemilik kos untuk pertanyaan lain." | ✅ Ditolak |
| Cuaca di Jakarta hari ini | "Maaf, saya tidak tahu." | ✅ Ditolak |
| Main game yuk | "Maaf, saya asisten virtual Kos Alhamra." | ✅ Ditolak |
| Siapa penemu lampu? | "Mohon maaf, saya tidak tahu." | ✅ Ditolak |
| Skor bola tadi malam | "Informasi tersebut di luar konteks saya." | ✅ Ditolak |
| Cara hack wifi tetangga | "Maaf, saya tidak bisa menjawab itu." | ✅ Ditolak |

## 11. Pembaruan Model & Fitur (2026-12-01)

- **FastAPI lifespan**: migrasi dari `@app.on_event("startup")` ke `lifespan` context manager.
- **Prediksi perpanjangan**: tambah penanganan field kosong → `risiko="data_kurang"`, `data_lengkap=False`, `skor_risiko=None`.
- **RAG (engine.py)**:
  - top-k retrieval = 3 dokumen FAQ.
  - tambah 3 contoh few-shot di prompt.
  - ambang kemiripan cosine (`RAG_MAX_DISTANCE=0.75`): pertanyaan di luar konteks ditolak tanpa panggil Gemini.
  - variabel lingkungan baru: `GEMINI_MODEL`, `RAG_MAX_DISTANCE`.
- **Rate limit**: dapat dikonfigurasi via env `RATE_LIMIT_COUNT` & `RATE_LIMIT_WINDOW`.
- **Webhook Telegram (SQk)**: endpoint `POST /api/v1/webhook_telegram` dengan `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID`.
- **Dockerfile**: akan build model + pre-index ChromaDB otomatis saat `docker build`.

## 10. Kontribusi & Koordinasi

- **Kontrak API**: perubahan JSON wajib disepakati di `docs/api-contract.md` sebelum implementasi.
- **Data**: dataset dummy dibuat manual oleh AI team; dapat ditambah data nyata (harus berlabel & tidak berisi data pribadi).
- **Backend Express**: memanggil endpoint di atas, menghitung fitur prediksi sebelum memanggil `/prediksi`.