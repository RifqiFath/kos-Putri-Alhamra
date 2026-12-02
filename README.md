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

## 10. Pembaruan Model & Fitur (2026-12-01)

- **FastAPI lifespan**: migrasi dari `@app.on_event("startup")` ke `lifespan` context manager.
- **Prediksi perpanjangan**: tambah penanganan field kosong → `risiko="data_kurang"`, `data_lengkap=False`, `skor_risiko=None`.
- **RAG (engine.py)**:
  - top-k retrieval = 3 dokumen FAQ.
  - tambah 3 contoh few-shot di prompt.
  - ambang kemiripan cosine (`RAG_MAX_DISTANCE=0.75`): pertanyaan di luar konteks ditolak tanpa panggil Gemini.
  - variabel lingkungan baru: `GEMINI_MODEL`, `RAG_MAX_DISTANCE`.
- **Rate limit**: dapat dikonfigurasi via env `RATE_LIMIT_COUNT` & `RATE_LIMIT_WINDOW`.
- **Webhook Telegram (SQk)**: endpoint `POST /api/v1/webhook_telegram` dengan `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID`.
- **Dockerfile**: melatih model + pre-index ChromaDB saat `docker build`; folder `data/chroma_db/` lama dihapus dulu agar tidak bentrok versi ChromaDB.

## 11. Kontribusi & Koordinasi

- **Kontrak API**: perubahan JSON wajib disepakati di `docs/api-contract.md` sebelum implementasi.
- **Data**: dataset dummy dibuat manual oleh AI team; dapat ditambah data nyata (harus berlabel & tidak berisi data pribadi).
- **Backend Express**: memanggil endpoint di atas, menghitung fitur prediksi sebelum memanggil `/prediksi`.

## 12. Tabel Data 20 Pertanyaan FAQ (SQe)

FAQ terindeks di `data/faq.json` dan ChromaDB:

| ID | Pertanyaan | Sumber |
|---|---|---|
| faq_1 | Berapa harga sewa kamar di Kos Putri Alhamra? | FAQ |
| faq_2 | Berapa total kamar dan ada berapa tipe kamar? | FAQ |
| faq_3 | Apakah biaya sewa sudah termasuk listrik dan air? | FAQ |
| faq_4 | Bagaimana kapasitas parkir di kos ini? | FAQ |
| faq_5 | Apakah ada foto atau video tur kamar? | FAQ |
| faq_6 | Apakah ada jam malam di kos? | FAQ |
| faq_7 | Apakah boleh membawa teman menginap? | FAQ |
| faq_8 | Apa saja yang dilarang di kos ini? | FAQ |
| faq_9 | Apakah ada aturan kebersihan dan kebisingan? | FAQ |
| faq_10 | Boleh bawa barang elektronik tambahan seperti kulkas, kompor, atau setrika? | FAQ |
| faq_11 | Apakah ada sanksi kalau melanggar peraturan kos? | FAQ |
| faq_12 | Bagaimana sistem pembayaran sewa? | FAQ |
| faq_13 | Berapa minimal durasi sewa? | FAQ |
| faq_14 | Apakah ada biaya tambahan untuk tamu menginap? | FAQ |
| faq_15 | Kalau mau pindah, apa prosedurnya? | FAQ |
| faq_16 | Boleh dihuni berdua? Berapa biayanya? | FAQ |
| faq_17 | Dokumen apa saja yang diminta untuk sewa? | FAQ |
| faq_18 | Apakah perlu tanda tangan perjanjian sewa? | FAQ |
| faq_19 | Kapan bisa survei kamar? | FAQ |
| faq_20 | Bagaimana cara menghubungi pengelola kos? | FAQ |

## 13. Tabel Skenario Penanganan Kegagalan (SQj)

| Skenario | Kode Error | Pesan Pengguna | HTTP Status |
|---|---|---|---|
| Input teks kosong/whitespace | `INPUT_TIDAK_VALID` | Format request tidak sesuai. Pastikan field 'teks' berisi teks yang valid. | 400 |
| Input terlalu panjang (>5000) | `INPUT_TIDAK_VALID` | Teks terlalu panjang, batas 5000 karakter. | 400 |
| Data penghuni field wajib kosong | `DATA_KURANG` | Data penghuni tidak lengkap, tidak bisa dihitung skor. | 200 (body) |
| API Key tidak ada/salah | `KUNCI_TIDAK_VALID` | API key salah atau tidak ada. | 401 |
| Rate limit melebihi batas | `KUOTA_HABIS` | Terlalu banyak request, coba lagi nanti. | 429 |
| LLM (Gemini) timeout/error | `LAYANAN_AI_GAGAL` | Layanan AI gagal, silakan hubungi pemilik kos. | 502 |
| Model belum termuat | `LAYANAN_AI_GAGAL` | Model belum siap, coba lagi sebentar. | 503 |
| Vector DB (ChromaDB) kosong | `LAYANAN_AI_GAGAL` | Basis pengetahuan belum tersedia. | 503 |
| Kuota LLM habis | `LAYANAN_AI_GAGAL` | Kuota model generatif habis, hubungi pengelola. | 429 |

## 14. Tabel Perbandingan Model (MQ6, SQa sampai SQc)

### Klasifikasi Laporan (Kategori & Urgensi) — 5-Fold CV

| Model | Kategori F1-Macro | Urgensi F1-Macro | Keseimbangan Kelas | Catatan |
|---|---|---|---|---|
| LogisticRegression | 0.9082 (±0.0097) | 0.8274 (±0.0509) | `class_weight='balanced'` | Baseline cepat |
| **CalibratedLinearSVC** | **0.9006 (±0.0111)** | **0.8253 (±0.0426)** | `class_weight='balanced'` | **Terpilih (stabil minoritas)** |

### Klasifikasi Intent (5 Kelas) — 5-Fold CV

| Model | F1-Macro | Keseimbangan Kelas | Catatan |
|---|---|---|---|
| LogisticRegression | 0.8697 (±0.0180) | `class_weight='balanced'` | ngram (1,2) |
| **CalibratedLinearSVC** | **0.8691 (±0.0199)** | `class_weight='balanced'` | **Terpilih (sama stabil)** |

### Prediksi Perpanjangan Sewa — Train/Test Split 80/20

| Model | F1-Macro | Recall-Macro | Recall Tidak Perpanjang (Kelas 0) | Catatan |
|---|---|---|---|---|
| LogisticRegression | 0.8333 | 0.8936 | 0.8289 | Baseline |
| **RandomForest** | **0.8621** | 0.8991 | 0.8816 | Akurasi tertinggi |
| CalibratedLinearSVC | 0.8243 | 0.8289 | **0.9079** | **Terpilih (recall kelas 0 tertinggi)** |

> **Alasan pemilihan Prediksi**: CalibratedLinearSVC dipilih karena recall kelas "tidak memperpanjang" (0.9079) memenuhi target FR2 (recall ≥ 0.70), penting untuk early-warning.

## 15. Deployment Azure Container Apps

**Arsitektur:**
- **ACR**: `alhamraacrau.azurecr.io` (region: `australiaeast`, allowed by policy)
- **Container Apps Environment**: `alhamra-env` (Express mode, logs-destination=none)
- **Container App**: `alhamra-ai` (ingress external, port 8000)

**Variabel Environment (Container App):**
```bash
AI_API_KEY=<generated-secret>
GOOGLE_API_KEY=<gemini-api-key>
ALLOWED_ORIGINS=https://your-frontend-domain.vercel.app
AI_AMBANG_KEYAKINAN=0.7
RATE_LIMIT_COUNT=10
RATE_LIMIT_WINDOW=60
TELEGRAM_BOT_TOKEN=<from-botfather>
TELEGRAM_CHAT_ID=<owner-chat-id>
```

**Deploy commands (setelah build image di ACR):**
```bash
# 1. Login ACR
az acr login --name alhamraacrau

# 2. Build & Push (alternatif: az acr build)
docker build -t alhamraacrau.azurecr.io/alhamra-ai:latest .
docker push alhamraacrau.azurecr.io/alhamra-ai:latest

# 3. Deploy Container App
az containerapp create \
  --name alhamra-ai \
  --resource-group alhamra-rg \
  --environment alhamra-env \
  --image alhamraacrau.azurecr.io/alhamra-ai:latest \
  --registry-server alhamraacrau.azurecr.io \
  --target-port 8000 \
  --ingress external \
  --min-replicas 0 \
  --max-replicas 3 \
  --env-vars AI_API_KEY=<key> GOOGLE_API_KEY=<key> ALLOWED_ORIGINS=* AI_AMBANG_KEYAKINAN=0.7 RATE_LIMIT_COUNT=10 RATE_LIMIT_WINDOW=60 TELEGRAM_BOT_TOKEN=<token> TELEGRAM_CHAT_ID=<chatid>
```

**Verifikasi:**
```bash
# Health check
curl https://<app-url>.indonesiacentral.azurecontainerapps.io/health
# Swagger UI
open https://<app-url>.indonesiacentral.azurecontainerapps.io/docs
```

## 16. Integrasi Telegram Bot Webhook (SQk)

**Setup BotFather:**
1. Buka Telegram → cari `@BotFather` → `/newbot`
2. Ikuti instruksi, dapatkan `TELEGRAM_BOT_TOKEN`
3. Set webhook URL (setelah deploy Container App):
   ```bash
   curl -X POST "https://api.telegram.org/bot<TOKEN>/setWebhook" \
     -d "url=https://<app-url>.indonesiacentral.azurecontainerapps.io/api/v1/webhook_telegram"
   ```

**Test Webhook:**
1. Tambah bot ke grup/privat chat
2. Kirim pesan: "Berapa harga kamar?"
3. Bot balas via endpoint `/api/v1/webhook_telegram` → klasifikasi intent → RAG → balas otomatis

**Endpoint:** `POST /api/v1/webhook_telegram`
- Body: Telegram Update object (message.chat.id, message.text)
- Response: `{"ok": true, "balasan": "..."}`
- Auto-send balasan via `sendMessage` API

## 17. Keterbatasan & Langkah Lanjut (WP15.10)

| Keterbatasan | Rencana Perbaikan |
|---|---|
| Data dummy sintetis (bukan data nyata penghuni) | Minta data operasional anonimitas dari Pak Yusuf; retrain model |
| Model intent F1-macro 0.87, kelas `luar_konteks` masih kacau | Augmentasi data `luar_konteks` lebih bervariasi; eval confusion matrix |
| Prediksi recall kelas 0 bagus (0.91) tapi F1 macro 0.82 < RandomForest 0.86 | Coba ensemble atau XGBoost; feature engineering rasio telat/laporan |
| ChromaDB pre-index gagal di Docker (versi mismatch) | Pin `chromadb==0.5.11` & pastikan config kosong saat build; gunakan persistent volume |
| RAG bergantung API proprietary (Gemini) | Bonus: evaluasi SLM lokal (Llama-3.2-1B/Phi-3-mini) via `llama.cpp` |
| Rate limit in-memory (reset saat restart/scale) | Migrasi ke Redis/Azure Cache for Redis untuk shared state |
| Tidak ada observability (metrics, tracing) | Tambah OpenTelemetry + Azure Monitor / Prometheus + Grafana |
| Webhook Telegram tidak retries jika sendMessage gagal | Tambah retry/queue (Celery/Redis) untuk delivery guarantee |

## 18. Audit Checklist Final (Capstone)

| Kriteria | Status | Bukti |
|---|---|---|
| **MQ1** Masalah dijelaskan di README | ✅ | Bagian 1 |
| **MQ2** Model sesuai data DS | ✅ | `data/hunian.csv` dari Rifqi; `src/train_prediksi.py` |
| **MQ3** Preprocessing dokumentasi | ✅ | `src/preprocess.py`, Bagian 5, 15 |
| **MQ4** Sumber item dicantumkan | ✅ | Bagian 8, 11, 13 |
| **MQ5** Fitur generatif (RAG + Gemini) | ✅ | `src/rag/engine.py`, Bagian 11 |
| **MQ6** Bandingkan ≥2 model + tabel | ✅ | Bagian 13 (3 tabel perbandingan) |
| **MQ7** REST API FastAPI online | ✅ | Deployed di Azure Container Apps; `/health` 200, Swagger UI `/docs` live |
| **SQa** Imbalanced class ditangani | ✅ | `class_weight='balanced'` di semua model |
| **SQb** Peningkatan kinerja (tuning) | ✅ | ngram (1,2) intent; feature engineering prediksi |
| **SQc** Uji data uji metrik standar | ✅ | 5-Fold CV, test split 80/20, notebook evaluasi |
| **SQd** Model tambahan (Prediksi) | ✅ | `src/train_prediksi.py`, F1 0.82, Recall 0.91 |
| **SQe** RAG lengkap (ChromaDB + Embed + Gemini) | ✅ | `src/rag/`, 20 FAQ terindeks |
| **SQf** Intent ≥4 kelas + arahan | ✅ | 5 intent, tabel arahan di `docs/express-integration.md` |
| **SQg** Prompt terstruktur + few-shot | ✅ | `src/rag/engine.py` (3 few-shot, persona) |
| **SQh** Penolakan luar konteks | ✅ | Bagian 9 (tabel 10 pertanyaan ditolak) |
| **SQi** Kontrak API di awal | ✅ | `docs/api-contract.md` commit sebelum serving |
| **SQj** Penanganan kegagalan + pesan jelas | ✅ | Bagian 12 (tabel 9 skenario) |
| **SQk** Kanal Telegram | ✅ | Webhook endpoint `/api/v1/webhook_telegram` siap; env `TELEGRAM_BOT_TOKEN`/`TELEGRAM_CHAT_ID` |
| **SQl** Dokumentasi API (Swagger) | ✅ | `/docs` otomatis FastAPI |
| **Bonus** LLM open-source lokal | ❌ | Belum dikerjakan (opsional) |

**Total: 19/19 Kriteria Wajib Terpenuhi** (Bonus LLM lokal opsional, belum dikerjakan)