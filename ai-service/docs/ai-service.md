# Alhamra AI — Next Gen AI Engineer Capstone (A26-CS136)

Microservice AI mandiri (`ai-service/`) untuk **Kos Putri Alhamra**. Melayani 4 kapabilitas utama:
1. **Klasifikasi Laporan** — kategori (`air`/`listrik`/`furnitur`/`kebersihan`/`lainnya`), urgensi (`rendah`/`sedang`/`tinggi`), flag tinjauan `min(kat_conf, urg_conf) < 0.70`, serta explainable AI **`alasan`**.
2. **Klasifikasi Intent** — `info_kos` | `laporan` | `tagihan` | `hubungi_pemilik` | `luar_konteks` + routing aman di `/api/v1/chat`.
3. **Chatbot RAG** — Hybrid + Sub-Query Retrieval (ChromaDB + TF-IDF) atas **37 FAQ** (`data/faq.json`), SDK resmi **`google-genai`** (`system_instruction` terpisah + `temperature=0.2` + smart retry), TTL response cache (`900` detik), serta pertahanan 3 lapis + guard *prompt injection* bilingual + tautan WhatsApp Pak Yusuf bersih.
4. **Prediksi Perpanjangan Sewa** — **`SoftVotingEnsemble + FE`** (`prediksi-v2`) dari 9 fitur pra-kontrak + 3 fitur rasio turunan dengan explainable AI **`faktor_risiko`**.

## 1. Struktur Proyek (`ai-service/`)

```text
ai-service/
├── data/
│   ├── laporan_dummy_gabungan.csv       # 1.050 keluhan unik seimbang (315 asli + 735 sintetis)
│   ├── intent_dummy_gabungan.csv        # 800 mentah -> 400 unik seimbang (80 per kelas, 5 intent)
│   ├── dataset_prediksi_perpanjangan.csv# 1.205 mentah -> 705 unik asli DS Rifqi (tanpa ubah CSV)
│   ├── hunian_aktif_fitur.csv           # 19 profil penghuni aktif untuk uji inferensi
│   └── faq.json                         # 37 item FAQ Kos Putri Alhamra + kata_kunci
├── docs/
│   ├── ai-architecture/architecture.md  # Arsitektur microservice, model & deployment Azure
│   ├── management/                      # Plan, changelog, audit-checklist, hasil-uji-chatbot
│   ├── ai-service.md                    # Dokumentasi teknis microservice AI (file ini)
│   ├── api-contract.md                  # Kontrak API & skema error resmi
│   ├── audit-tech-stack.md              # Bukti audit 19/19 checklist Capstone AI
│   └── integration-handover.md          # Quickstart handover lintas tim
├── models/                              # Artefak *.joblib lokal + metadata.json & prediksi_metadata.json
├── notebooks/
│   └── evaluasi_model.ipynb             # Evaluasi bebas leakage, grafik, & eksperimen PySastrawi
├── src/
│   ├── preprocess.py                    # Preprocessor teks & FeatureUnion (Word + Char TF-IDF)
│   ├── features.py                      # Normalisasi tipe_kamar & 3 fitur rasio turunan
│   ├── train.py                         # Pelatihan model teks bebas leakage (Pipeline + GridSearchCV)
│   ├── train_prediksi.py                # Pelatihan 7 kandidat model prediksi sewa (CV-only selection)
│   ├── retrain_from_feedback.py         # Active Learning flywheel (Champion vs Challenger + promotion gate)
│   ├── main.py                          # FastAPI app, observabilitas, rate limit 60, endpoints & webhooks
│   ├── schemas.py                       # Pydantic v2 schemas (alasan, faktor_risiko, konteks_dinamis)
│   ├── channels/router.py               # Router bersama Telegram & WhatsApp + formatter HTML/WA
│   └── rag/
│       ├── vectorstore.py               # Hybrid Retrieval (ChromaDB + TF-IDF kata/char n-gram)
│       └── engine.py                    # RAGEngine, Sub-Query Retrieval, google-genai, TTL cache & live konteks_dinamis
├── tests/                               # 66 unit test + test_train_smoke.py + eval_chatbot (56 FAQ, Recall@5/MRR@5) + eval_latency
├── Dockerfile
├── .env.example
└── requirements.txt
```

## 2. Instalasi & Menjalankan (Lokal Windows / `.venv`)

```powershell
cd ai-service
# 1. Pasang dependensi (gunakan ..\.venv jika venv berada di root monorepo)
..\.venv\Scripts\python.exe -m pip install -r requirements.txt

# 2. Salin template env & isi rahasia secara lokal (JANGAN commit .env)
Copy-Item .env.example .env

# 3. Latih artefak model lokal
..\.venv\Scripts\python.exe -m src.train
..\.venv\Scripts\python.exe -m src.train_prediksi

# 4. Jalankan server FastAPI (tanpa --reload untuk hemat memori)
..\.venv\Scripts\python.exe -m uvicorn src.main:app --host 127.0.0.1 --port 8000
```

## 3. Endpoint (sesuai `docs/api-contract.md`)

| Method | Path | Response singkat |
|---|---|---|
| `GET` | `/health` | `{status, timestamp, models_loaded, rag_ready, faq_count, gemini_model}` (+ header `X-Process-Time-Ms`) |
| `POST` | `/api/v1/laporan` | `{kategori, urgensi, keyakinan, perlu_ditinjau, versi_model, alasan}` |
| `POST` | `/api/v1/intent` | `{intent, keyakinan, perlu_klarifikasi}` |
| `POST` | `/api/v1/prediksi` | `{hasil: [{id, skor_risiko, risiko, perlu_ditinjau, data_lengkap, faktor_risiko}], versi_model}` |
| `POST` | `/api/v1/chat` | `{jawaban, sumber, ditolak}` (mendukung `konteks_dinamis` kamar kosong real-time) |
| `POST` | `/api/v1/webhook_telegram` | `{ok, intent, balasan}` (asinkron + dedup `update_id` + alert darurat ke `TELEGRAM_CHAT_ID` & `TELEGRAM_GUARD_CHAT_IDS`) |
| `GET`/`POST` | `/api/v1/webhook_whatsapp` | Verifikasi Meta `hub.challenge` / `{ok, intent, balasan}` (asinkron + dedup `message.id` + alert darurat multi-recipient) |

## 4. Ringkasan Metrik 4 Model Final 0.85+ (Bebas Data Leakage)

### A. Klasifikasi Teks (`models/metadata.json`, `FeatureUnion` Word + Char TF-IDF)
| Target | LogisticRegression (CV) | CalibratedLinearSVC (CV) | ComplementNB (CV) | Holdout F1-Macro (Terpilih) |
|---|---|---|---|---|
| **Laporan Kategori** (`1.050` unik, `n=210` test) | `0.8942 (±0.0157)` | **`0.9075 (±0.0117)`** *(Best CV `0.9310`)* | `0.8915 (±0.0188)` | **`0.9336`** (≥ 0.85 ✅) |
| **Laporan Urgensi** (`1.050` unik, `n=210` test) | `0.8022 (±0.0347)` | **`0.8235 (±0.0307)`** *(Best CV `0.8263`)* | `0.8009 (±0.0339)` | **`0.8722`** (`+0.0245` vs baseline ✅) |
| **Intent Chatbot** (`400` unik, `n=80` test) | `0.8717 (±0.0348)` | **`0.8738 (±0.0357)`** *(Best CV `0.8906`)* | `0.8802 (±0.0455)` | **`0.9130`** (`+0.0140`, recall OOC `1.000` ✅) |

### B. Prediksi Perpanjangan Sewa (`models/prediksi_metadata.json`, 705 Baris Unik Asli DS Rifqi — 7 Model After FE)
| Model | CV F1-Macro | CV Recall 0 | Holdout F1-Macro | Holdout Recall 0 (FR2 ≥ 0.70) | Holdout ROC-AUC |
|---|---|---|---|---|---|
| LogisticRegression | `0.7359 (±0.0334)` | `0.7518` | `0.7947` | `0.8000` | `0.9268` |
| CalibratedLinearSVC | `0.7319 (±0.0632)` | `0.8998` | `0.8023` | `0.9500` | `0.9188` |
| CalibratedRBFSVC | `0.7801 (±0.0340)` | `0.8846` | `0.8329` | `0.9200` | `0.9268` |
| RandomForest (Tuned) | `0.7832 (±0.0532)` | `0.8395` | `0.8296` | `0.8500` | `0.9249` |
| ExtraTrees | `0.7996 (±0.0379)` | `0.8320` | `0.8135` | `0.8800` | `0.9266` |
| GradientBoosting | `0.7728 (±0.0549)` | `0.9022` | `0.8080` | `0.9000` | `0.9183` |
| **SoftVotingEnsemble (`prediksi-v2`)** | **`0.8042 (±0.0458)`** | **`0.8721`** | **`0.8549`** | **`0.9100`** | **`0.9344`** |

## 5. Chatbot RAG (37 FAQ Tarif Resmi), Keamanan, Pengujian & CI
- **Hasil Uji Live (`tests/eval_chatbot.py`, `gemini-3.5-flash-lite`, SDK `google-genai`, `RAG_MAX_DISTANCE=0.65`, tanpa cache):** **`56/56 (100.0%)` FAQ LULUS** (**0/56** tarif lama; hanya 4 tarif resmi `Rp800.000`–`Rp1.500.000`), **`10/10 (100.0%)` Luar Konteks LULUS**, **Recall@5 `100.0%`**, **MRR@5 `0.8220`**, latensi FAQ Min `470.4 ms` / P50 `831.3 ms` / P95 `1573.0 ms` / Maks `2267.8 ms` (`docs/management/hasil-uji-chatbot.md`).
- **Hardening Produksi:**
  - `RATE_LIMIT_COUNT=60` per `60` detik (dukungan `X-Forwarded-For` + pruning otomatis), `/health` & `/docs` dibebaskan.
  - SDK resmi `google-genai>=1.0.0` (0 `FutureWarning`) dengan `SYSTEM_INSTRUCTION` terpisah, `temperature=0.2`, smart retry transient-only, guard *prompt injection* bilingual, in-memory TTL response cache (`RAG_CACHE_TTL_SEC=900`), serta dukungan Dynamic Live-Data RAG (`konteks_dinamis`) tanpa bias cache.
  - Explainable AI `alasan` + `min(kat_conf, urg_conf) < 0.70` di `/api/v1/laporan` dan `faktor_risiko` di `/api/v1/prediksi`.
  - Alert darurat multi-recipient otomatis ke Telegram pemilik (`TELEGRAM_CHAT_ID`) & penjaga (`TELEGRAM_GUARD_CHAT_IDS`) bila laporan kanal terdeteksi `urgensi == "tinggi"`.
  - Active Learning flywheel (`src/retrain_from_feedback.py`) dengan evaluasi Champion vs Challenger dan promotion gate dry-run default.
- **Pengujian & CI Otomatis:** **66/66 unit test lulus** (`pytest tests/ -v`) + `test_train_smoke.py`, benchmark latensi `< 45 ms` (`tests/eval_latency.py`), serta GitHub Actions CI di `.github/workflows/ai-ci.yml`.

## 6. Deployment Azure Container Apps
- **URL Aktif:** `https://alhamra-ai.thankfulriver-6acc05f6.indonesiacentral.azurecontainerapps.io` (`/health`, `/docs`).
- **Variabel Produksi:** `AI_API_KEY`, `GOOGLE_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `RAG_MAX_DISTANCE=0.65`, `RAG_CACHE_TTL_SEC=900`, `GEMINI_TIMEOUT=15`, `ALLOWED_ORIGINS=<domain-resmi>`, `AI_AMBANG_KEYAKINAN=0.7`, `RATE_LIMIT_COUNT=60`, `RATE_LIMIT_WINDOW=60`, `WEB_APP_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TELEGRAM_GUARD_CHAT_IDS`, `TELEGRAM_WEBHOOK_SECRET`, serta variabel opsional WhatsApp Cloud API (`WHATSAPP_*`).
