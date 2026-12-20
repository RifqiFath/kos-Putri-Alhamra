# Kos Putri Alhamra

**Platform Manajemen Operasional, Pelaporan Kerusakan Berbasis AI, dan Keuangan Kos Putri Alhamra**

Dikembangkan oleh **Tim Capstone A26-CS136** — Program **ASAH 2026** untuk **Kos Putri Alhamra** (hunian mahasiswi di sekitar kampus UNRI, STIFAR, dan UIN Pekanbaru milik Bapak Yusuf).

---

## Ringkasan Proyek

Aplikasi web terintegrasi yang menghubungkan calon penghuni, penghuni aktif, penjaga kos, dan pemilik dalam satu alur operasional:

- **Landing Page Publik & Asisten AI:** Informasi kamar, tarif, fasilitas, galeri, peta lokasi, FAQ, serta chatbot asisten berbasis AI untuk calon penghuni.
- **Portal Penghuni:** Pemantauan status hunian & tagihan sewa, unggah bukti transfer, kuitansi digital, pelaporan kerusakan fasilitas dengan klasifikasi AI otomatis, serta pembaruan status perbaikan.
- **Portal Penjaga:** Antrean tugas perbaikan kamar & fasilitas, pembaruan progres & biaya realisasi, unggah foto proses/hasil perbaikan, serta kontrol kebersihan harian area bersama.
- **Portal Pemilik:** Denah okupansi 20 kamar, verifikasi pembayaran sewa, manajemen tarif & paket durasi, buku kas & pengeluaran operasional, rekap keuangan bulanan, penugasan penjaga, inspeksi hasil perbaikan, serta prediksi retensi penghuni berbasis AI.

---

## Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend** | React 19, Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide React |
| **Backend** | Node.js, Express 5, Joi, JSON Web Token (JWT), Multer, BcryptJS |
| **Database & Storage** | PostgreSQL (Supabase), Supabase Storage (`foto-laporan`, `bukti-bayar`) |
| **Layanan AI & Bot** | Python 3.12, FastAPI, scikit-learn, PySastrawi, ChromaDB, Sentence-Transformers, Google Gemini API (`google-genai`), Telegram Bot & WhatsApp Cloud API |
| **Data Science & Analitik** | Python 3.12, Pandas, Scikit-Learn, Jupyter Notebook, Streamlit |

---

## Arsitektur Backend

Backend dibangun menggunakan pendekatan **Modular Architecture (Feature-Based)** yang dipadukan dengan **Layered Architecture** di dalam setiap modul fitur (`backend/src/modules/<fitur>/`):

```text
Request ─▶ *.routes.js ─▶ *.validasi.js ─▶ *.controller.js ─▶ *.service.js ─▶ *.repository.js ─▶ PostgreSQL / Storage
```

- **`*.routes.js`** — Definisi rute Express, guard autentikasi (`verifikasiToken`, `cekRole`), rate limiting, dan upload middleware.
- **`*.validasi.js`** — Skema validasi input (`Joi`) untuk `params`, `query`, dan `body`.
- **`*.controller.js`** — Penanganan HTTP (`req`/`res`), penerusan parameter ke service, dan pemetaan status error.
- **`*.service.js`** — Aturan bisnis, orkestrasi transaksi, integrasi AI, dan pengiriman notifikasi.
- **`*.repository.js`** — Kueri SQL PostgreSQL dan operasi penyimpanan berkas Supabase Storage.

---

## Struktur Direktori

```text
Kos/
├── backend/
│   ├── src/
│   │   ├── config/          # Koneksi database PostgreSQL (pg) & Supabase Storage
│   │   ├── jobs/            # Penjadwal otomatis pengingat & penerbitan tagihan
│   │   ├── middlewares/     # Autentikasi JWT, RBAC, validasi Joi, upload Multer
│   │   ├── modules/         # 14 modul fitur (auth, chat, kamar, kebersihan, keuangan,
│   │   │                    #   laporan, notifikasi, pembayaran, pengeluaran, penghuni,
│   │   │                    #   pengingat, prediksi, tagihan, tarif)
│   │   ├── services/        # Layanan bersama (AI, tagihan, pengingat, rekap, notifikasi)
│   │   ├── utils/           # Utilitas penanggalan WIB & helper umum
│   │   └── server.js        # Entrypoint Express API (/api/v1)
│   ├── db/                  # Skema awal (000), migrasi bernomor, dan seed FAQ
│   ├── .env.example         # Template variabel lingkungan backend
│   └── package.json
├── ai-service/              # Microservice AI (FastAPI, Klasifikasi Teks, Prediksi Sewa, Chatbot RAG)
│   ├── src/                 # API FastAPI, preprocessing, training, RAG & router kanal
│   ├── data/                # Dataset gabungan & basis pengetahuan FAQ (37 entri)
│   ├── models/              # Metadata evaluasi model & artefak joblib lokal
│   ├── notebooks/           # Notebook evaluasi model bebas data leakage
│   ├── tests/               # Unit test & skrip evaluasi chatbot/latensi
│   ├── docs/                # Kontrak API AI, audit tech stack & laporan evaluasi
│   ├── .env.example         # Template variabel lingkungan layanan AI
│   └── README.md            # Dokumentasi lengkap jalur Next Gen AI Engineer
├── data-science/            # Notebook wrangling, EDA, model retensi, & dasbor Streamlit jalur Data Science
├── frontend/                # Aplikasi React + Vite (Soft Bento UI)
│   ├── src/
│   │   ├── app/             # Root App, router & guard peran, serta layout utama
│   │   ├── modules/         # 10 modul fitur (auth, publik, chat, penghuni, kamar,
│   │   │                    #   laporan, kebersihan, keuangan, notifikasi, dasbor)
│   │   ├── shared/          # Komponen umum, ToastContext, Axios client, aset & utilitas
│   │   └── main.jsx         # Entrypoint Vite/React
│   ├── .env.example         # Template variabel lingkungan frontend
│   └── package.json
├── docs/
│   ├── api.md               # Daftar kontrak endpoint REST API backend
│   ├── erd.md               # ERD lengkap 21 tabel database
│   ├── spec.md              # Spesifikasi fungsional, alur bisnis, & skema data
│   └── styleguide.md        # Panduan desain Soft Bento & konvensi penulisan kode
└── README.md
```

---

## Struktur Database

Database PostgreSQL (Supabase) terdiri dari **21 tabel**. Struktur lengkapnya ada di [`backend/db/000_skema_awal.sql`](backend/db/000_skema_awal.sql) dan diagram beserta kolom tiap tabel ada di [`docs/erd.md`](docs/erd.md).

```mermaid
erDiagram
    akun ||--o| penghuni : "profil"
    penghuni ||--o{ hunian : "menempati"
    kamar ||--o{ hunian : "ditempati"
    hunian ||--o{ tagihan : "ditagih"
    tagihan ||--o{ pembayaran : "dibayar"
    tagihan ||--o{ pengingat_log : "diingatkan"
    hunian ||--o{ prediksi_perpanjangan : "diprediksi"
    tarif ||--o{ tarif_diskon : "potongan paket"
    akun ||--o{ laporan : "melapor"
    kamar ||--o{ laporan : "lokasi"
    laporan ||--o{ pekerjaan : "ditugaskan"
    akun ||--o{ pekerjaan : "penjaga"
    laporan ||--o{ foto : "dokumentasi"
    pekerjaan ||--o{ foto : "foto pengerjaan"
    laporan ||--o{ riwayat_laporan : "timeline"
    laporan ||--o{ riwayat_klasifikasi : "hasil AI"
    akun ||--o{ kontrol_kebersihan : "petugas"
    akun ||--o{ pengeluaran : "mencatat"
    pekerjaan ||--o{ pengeluaran : "biaya perbaikan"
    akun ||--o{ pembayaran : "memverifikasi"
    akun ||--o{ notifikasi : "menerima"
    akun ||--o{ riwayat_chat : "bertanya"
```

`pengaturan_pengingat` dan `faq` berdiri sendiri tanpa relasi. Foto laporan dan kebersihan disimpan di Supabase Storage bucket `foto-laporan`, bukti transfer di bucket `bukti-bayar`; database hanya menyimpan path atau URL-nya.

---

## Tautan Layanan Online & Petunjuk Penggunaan

| Layanan | Tautan | Keterangan |
| :--- | :--- | :--- |
| **Aplikasi Web (Vercel)** | https://kos-putri-alhamra.vercel.app | Landing page publik, katalog kamar (`/kamar`), chatbot AI, dan portal peran |
| **Backend API Health (Azure VM)** | https://kos-alhamra-api.indiasouthcentral.cloudapp.azure.com/api/v1/health | Pemeriksaan status server Express dan koneksi PostgreSQL |
| **Dokumentasi API AI / Swagger UI (Azure Container Apps)** | https://alhamra-ai.thankfulriver-6acc05f6.indonesiacentral.azurecontainerapps.io/docs | Dokumentasi interaktif FastAPI untuk klasifikasi, RAG, prediksi, dan webhook |
| **Bot Telegram 24 Jam** | https://t.me/Alhamraaa_bot (`@Alhamraaa_bot`) | Asisten virtual Alhamra AI 24 jam dengan tombol menu cepat 1-tap |
| **Dashboard Analitik (Streamlit)** | https://kos-putri-alhamra.streamlit.app/ | Dashboard interaktif untuk eksplorasi EDA, tren pendapatan, okupansi kamar, serta temuan dan rekomendasi bisnis |

### Alur Penggunaan Singkat

- **Calon Penghuni (Tanpa Login):** Buka landing page dan halaman katalog kamar (`/kamar`) untuk melihat rincian tipe kamar, tarif resmi, fasilitas, lokasi, serta bertanya langsung lewat ikon chatbot AI di website. Dapat pula membuka Bot Telegram `@Alhamraaa_bot` lalu mengirim `/start` atau `/menu` untuk memilih tombol cepat 1-tap (Harga & Diskon, Fasilitas & Kamar, Lokasi & Kampus, Jam Malam & Aturan, Website & Katalog, serta kontak Pak Yusuf).
- **Penghuni:** Masuk melalui halaman `/login` untuk memantau status hunian dan tagihan bulanan, mengunggah foto bukti transfer serta mengunduh kuitansi digital saat lunas, melaporkan kerusakan fasilitas beserta foto kondisi awal (kategori dan urgensi diklasifikasikan otomatis oleh AI), dan memantau progres perbaikan.
- **Penjaga & Petugas Kebersihan:** Masuk melalui `/login` untuk memantau antrean tiket perbaikan, memperbarui status pengerjaan beserta catatan teknisi, biaya realisasi, dan foto hasil perbaikan, serta mencatat kontrol kebersihan harian area bersama.
- **Pemilik:** Masuk melalui `/login` untuk melihat denah okupansi 20 kamar, memverifikasi bukti pembayaran sewa, mengatur tarif dan paket durasi, mengelola buku kas & pengeluaran operasional, meninjau hasil perbaikan, serta membuka halaman **Prediksi Retensi Penghuni (AI Churn Risk)** untuk melihat skor risiko dan faktor penyebab utama setiap penghuni aktif.

> **Catatan Keamanan:** Demi menjaga keamanan lingkungan produksi, akun demo, kredensial database, dan nilai `X-API-Key` tidak dicantumkan di repositori publik ini dan dibagikan melalui kanal terbatas kepada asesor.

---

## Memulai Secara Lokal

### Prasyarat

- **Node.js** v18+ (direkomendasikan v20 / v22) dan **npm** v9+
- **Python** 3.11 / 3.12+ (untuk menjalankan layanan AI `ai-service/` dan analitik `data-science/`)
- Akses database **PostgreSQL / Supabase** serta berkas variabel lingkungan `.env` yang disalin dari `.env.example`

### Setup Environment (`.env.example` → `.env`)

Salin masing-masing berkas template menjadi `.env` sebelum menjalankan layanan:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
cp ai-service/.env.example ai-service/.env
```

> **Catatan Windows PowerShell:** Gunakan `Copy-Item` (misal `Copy-Item backend\.env.example backend\.env`) dan **jangan pernah melakukan commit** terhadap berkas `.env` yang berisi nilai rahasia.

Ringkasan variabel lingkungan inti yang perlu diisi pada masing-masing layanan:
- **`backend/.env`** (lihat [backend/.env.example](backend/.env.example)): `PORT` (default `5000`), `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `SUPABASE_BUCKET_FOTO`, `JWT_SECRET`, `AI_SERVICE_URL`, `AI_SERVICE_KEY`, `CORS_ORIGIN`.
- **`frontend/.env`** (lihat [frontend/.env.example](frontend/.env.example)): `VITE_API_BASE_URL`.
- **`ai-service/.env`** (lihat [ai-service/.env.example](ai-service/.env.example)): `GOOGLE_API_KEY`, `AI_API_KEY`, `ALLOWED_ORIGINS`, `WEB_APP_URL`, serta variabel opsional `TELEGRAM_BOT_TOKEN` / `WHATSAPP_*` (daftar lengkap tersedia di [ai-service/.env.example](ai-service/.env.example)).

### 1. Menjalankan Backend

```bash
cd backend
npm install
npm run dev        # development dengan nodemon (atau npm start untuk produksi)
```

Server backend berjalan pada `http://localhost:5000` dengan prefix `/api/v1`.

> **Catatan port:** proxy Vite di `frontend/vite.config.js` meneruskan `/api` ke `http://localhost:3000`. Jika `VITE_API_BASE_URL` dikosongkan, isi `PORT=3000` di `backend/.env`; atau biarkan `PORT=5000` dan isi `VITE_API_BASE_URL=http://localhost:5000/api/v1` di `frontend/.env`.

### 2. Menjalankan Frontend

```bash
cd frontend
npm install
npm run dev
```

Aplikasi frontend dapat diakses melalui `http://localhost:5173`.

### 3. Build Produksi Frontend

```bash
cd frontend
npm run build
npm run preview
```

### 4. Menjalankan Layanan AI & Mengunduh Model ML (`.joblib`)

Artefak model machine learning siap pakai (`.joblib`) tersedia di Google Drive: [Folder Model AI A26-CS136](https://drive.google.com/drive/folders/1CuVQP6c7Ruq6Jf3oDWyM0w36w0CUav7K?usp=sharing) (akses *Viewer* dibuka untuk `capstone@student.devacademy.id` dan publik *Anyone with the link*).

Unduh keenam berkas berikut lalu simpan ke dalam direktori `ai-service/models/`:
- `laporan_kategori.joblib`
- `laporan_urgensi.joblib`
- `vectorizer.joblib`
- `intent.joblib`
- `intent_vectorizer.joblib`
- `prediksi.joblib`

Atau latih ulang langsung dari dataset lokal di `ai-service/data/`, lalu jalankan server FastAPI:

```bash
cd ai-service
python -m venv .venv
# Aktifkan .venv, lalu pasang dependensi:
pip install -r requirements.txt

# (Opsional jika tidak mengunduh .joblib dari Google Drive) Latih ulang model lokal:
python -m src.train
python -m src.train_prediksi

# Jalankan server FastAPI:
uvicorn src.main:app --host 127.0.0.1 --port 8000
```

Dokumentasi interaktif Swagger UI lokal tersedia di `http://127.0.0.1:8000/docs`. Panduan detail instalasi, arsitektur, metrik evaluasi, dan pengujian AI tersedia di [ai-service/README.md](ai-service/README.md).

### 5. Menjalankan Notebook & Dasbor Data Science (Opsional)

Model retensi jalur Data Science (`data-science/model/model_perpanjangan.joblib`) sudah tersedia langsung di dalam repositori. Untuk menjalankan dasbor analitik Streamlit secara lokal:

```bash
cd data-science
pip install -r requirements.txt
streamlit run dashboard/app.py
```

Penjelasan lengkap mengenai notebook wrangling, EDA, evaluasi model, dan dasbor dapat dibaca di [data-science/README.md](data-science/README.md).

---

## Ringkasan Modul API (`/api/v1`)

| Prefix Endpoint | Deskripsi |
| :--- | :--- |
| `/api/v1/health` | Pemeriksaan koneksi server dan database |
| `/api/v1/auth` | Login, profil pengguna aktif, dan ubah password |
| `/api/v1/kamar` | Daftar kamar dan status okupansi |
| `/api/v1/penghuni` | Manajemen data penghuni dan hunian aktif |
| `/api/v1/laporan` | Pelaporan kerusakan, prediksi AI, penugasan, progres, dan foto |
| `/api/v1/kebersihan` | Jadwal dan pencatatan kontrol kebersihan harian |
| `/api/v1/tagihan` | Daftar tagihan sewa, detail, dan penerbitan tagihan |
| `/api/v1/pembayaran` | Unggah bukti bayar penghuni dan verifikasi pemilik |
| `/api/v1/keuangan` | Ringkasan kas, buku mutasi, dan rekap bulanan |
| `/api/v1/keuangan/pengeluaran` | Pencatatan dan riwayat pengeluaran operasional |
| `/api/v1/pengingat` | Pengingat tagihan jatuh tempo |
| `/api/v1/tarif` | Daftar tarif sewa, pratinjau harga, pengaturan AC & paket durasi |
| `/api/v1/notifikasi` | Daftar dan penandaan notifikasi per akun |
| `/api/v1/chat` | Asisten chatbot informasi kos (publik) |
| `/api/v1/faq` | Daftar FAQ landing page (publik) |
| `/api/v1/prediksi` | Prediksi retensi penghuni / AI Churn Risk (khusus pemilik) |

---

## Dokumentasi Lanjutan

- [Dokumentasi Layanan AI & Jalur Next Gen AI Engineer](ai-service/README.md)
- [Dokumentasi Jalur Data Science](data-science/README.md)
- [Kontrak REST API Backend](docs/api.md)
- [Spesifikasi Sistem & Alur Bisnis](docs/spec.md)
- [ERD Database](docs/erd.md)
- [Panduan Gaya Desain & Kode](docs/styleguide.md)

---

## Tim Pengembang

Proyek ini dikembangkan oleh **Tim Capstone A26-CS136** pada program **ASAH 2026** untuk **Kos Putri Alhamra**.

| ID Peserta | Nama | Peran |
| :--- | :--- | :--- |
| FS308B6Y0586 | Fathin Ahmad Zidan | AI Full-Stack Developer |
| FS308B6X0203 | Anggita Natarina | AI Full-Stack Developer |
| FS308B6X1698 | Syifa 'Alin Anufy | AI Full-Stack Developer |
| DS308B6Y1251 | Muhammad Rifqi Fathurrahman | Data Science Specialist |
| AE308B6Y0060 | Afdhal Fidi Ansori | Next Gen AI-Engineer |
| AE308B6Y1804 | Yusuf Budiawan Azri | Next Gen AI-Engineer |
