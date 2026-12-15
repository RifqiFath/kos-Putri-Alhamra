# Kos Putri Alhamra

**Platform Manajemen Operasional, Pelaporan Kerusakan Berbasis AI, dan Keuangan Kos Putri Alhamra**

Dikembangkan oleh **Tim Capstone A26-CS136** — Program **ASAH 2026** untuk **Kos Putri Alhamra** (hunian mahasiswi di sekitar kampus UNRI, STIFAR, dan UIN Pekanbaru milik Bapak Yusuf).

---

## Ringkasan Proyek

Aplikasi web terintegrasi yang menghubungkan calon penghuni, penghuni aktif, penjaga kos, dan pemilik dalam satu alur operasional:

- **Landing Page Publik & Asisten AI:** Informasi kamar, tarif, fasilitas, galeri, peta lokasi, FAQ, serta chatbot asisten berbasis AI untuk calon penghuni.
- **Portal Penghuni:** Pemantauan status hunian & tagihan sewa, unggah bukti transfer, kuitansi digital, pelaporan kerusakan fasilitas dengan klasifikasi AI otomatis, serta pembaruan status perbaikan.
- **Portal Penjaga:** Antrean tugas perbaikan kamar & fasilitas, pembaruan progres & biaya realisasi, unggah foto proses/hasil perbaikan, serta kontrol kebersihan harian area bersama.
- **Portal Pemilik:** Denah okupansi 20 kamar, verifikasi pembayaran sewa, manajemen tarif & paket durasi, buku kas & pengeluaran operasional, rekap keuangan bulanan, penugasan penjaga, serta inspeksi hasil perbaikan.

---

## Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend** | React 19, Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide React |
| **Backend** | Node.js, Express 5, Joi, JSON Web Token (JWT), Multer, BcryptJS |
| **Database & Storage** | PostgreSQL (Supabase), Supabase Storage (`foto-laporan`, `bukti-bayar`) |
| **Layanan AI & Otomasi** | Klasifikasi laporan kerusakan & asisten chat berbasis AI, serta penjadwal pengingat & tagihan |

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
│   └── package.json
├── ai-service/              # Microservice AI (FastAPI, Klasifikasi Teks, Prediksi Sewa, Chatbot RAG)
│   ├── src/                 # API FastAPI, preprocessing, training, RAG & router kanal
│   ├── data/                # Dataset gabungan & basis pengetahuan FAQ (37 entri)
│   ├── models/              # Metadata evaluasi model & artefak joblib lokal
│   ├── notebooks/           # Notebook evaluasi model bebas data leakage
│   ├── tests/               # Unit test & skrip evaluasi chatbot/latensi
│   ├── docs/                # Kontrak API AI, audit tech stack & laporan evaluasi
│   └── README.md            # Dokumentasi lengkap jalur Next Gen AI Engineer
├── data-science/            # Notebook wrangling, EDA, model retensi, & dasbor Streamlit jalur Data Science
├── frontend/                # Aplikasi React + Vite (Soft Bento UI)
│   ├── src/
│   │   ├── app/             # Root App, router & guard peran, serta layout utama
│   │   ├── modules/         # 10 modul fitur (auth, publik, chat, penghuni, kamar,
│   │   │                    #   laporan, kebersihan, keuangan, notifikasi, dasbor)
│   │   ├── shared/          # Komponen umum, ToastContext, Axios client, aset & utilitas
│   │   └── main.jsx         # Entrypoint Vite/React
│   └── package.json
├── docs/
│   ├── agent.md             # Panduan arsitektur & aturan pengembangan
│   ├── spec.md              # Spesifikasi fungsional, alur bisnis, & skema data
│   └── styleguide.md        # Panduan desain Soft Bento & konvensi penulisan kode
└── README.md
```

---

## Memulai Secara Lokal

### Prasyarat

- **Node.js** v18+ (direkomendasikan v20 / v22)
- **npm** v9+
- Akses database **PostgreSQL / Supabase** dan variabel lingkungan `.env` pada `backend/` dan `frontend/`.

### 1. Menjalankan Backend

```bash
cd backend
npm install
npm run dev        # development dengan nodemon (atau npm start untuk produksi)
```

Server backend berjalan pada `http://localhost:3000` dengan prefix `/api/v1`.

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
- [Arsitektur & Aturan Pengembangan](docs/agent.md)
- [Spesifikasi Sistem & Alur Bisnis](docs/spec.md)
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
