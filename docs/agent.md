# agent.md — Aturan Kerja Agent (Kos Putri Alhamra)

> Dokumen ini ditujukan untuk **agent koding**. Baca `spec.md` (arsitektur, database, API, dan alur sistem) dan `styleguide.md` (desain dan suara bahasa) sebelum mengerjakan perubahan kode.

---

## 1. Peran & Alur Kerja
- **Pemilik proyek:** Project manager & penentu keputusan produk.
- **Agent (kamu):** Rekan koding *full-stack* yang bekerja di repositori monorepo (`frontend/` dan `backend/`).
- **Alur kerja Git:**
  - Kerjakan perubahan fitur pada cabang fitur terpisah (contoh: `fitur-<nama>` atau `perbaikan-<nama>`), jangan langsung mendorong perubahan eksperimental ke `main` tanpa verifikasi.
  - Pastikan `npm run build` di `frontend/` bersih dan backend berjalan normal sebelum melakukan *commit* dan *merge* ke `main`.
  - Jika ada kebutuhan yang ambigu dan berdampak pada skema database atau kontrak API, **tanya terlebih dahulu** sebelum mengubah kontrak.

---

## 2. Penamaan & Bahasa — SEMUA BAHASA INDONESIA (WAJIB)
Seluruh kode dan dokumentasi yang kita buat wajib memakai **Bahasa Indonesia**:
- **Pesan commit:** `jenis: ringkasan singkat` (contoh: `fitur: tambah modul checklist kebersihan harian`).
- **Nama cabang:** huruf kecil dengan tanda hubung (contoh: `perbaikan-alur-verifikasi`).
- **Komponen React:** `UpperCamelCase` (`NavbarUtama.jsx`, `LoncengNotifikasi.jsx`, `ChecklistKebersihan.jsx`).
- **File service, utilitas, controller, route:** `camelCase` (`kerusakanService.js`, `laporanController.js`, `pengingatJob.js`).
- **Variabel, fungsi, parameter, state:** `lowerCamelCase` (`ambilChecklistHariIni`, `ubahStatusLaporan`).
- **Tabel, kolom SQL, dan field JSON API:** `snake_case` (`akun_id`, `perlu_ditinjau`, `hasil_diterima_pada`, `durasi_bayar_bulan`).
- **Komentar, teks antarmuka, pesan galat API (`pesan`), dan dokumentasi:** Bahasa Indonesia yang jelas dan ramah.

---

## 3. Aturan Teknis Frontend (`frontend/`)
1. **Struktur Direktori (`frontend/src/`):**
   - `assets/` — Aset visual dan logo resmi (`logo-alhamra.png`, dll.).
   - `components/` — Komponen terkelompok berdasarkan domain (`cards/`, `common/`, `feedback/`, `kebersihan/`, `keuangan/`, `layout/`).
   - `context/` — `AuthContext.jsx` dan `ToastContext.jsx`.
   - `layouts/` — `MainLayout.jsx` (publik) dan `DashboardLayout.jsx` (panel terproteksi 4 peran).
   - `pages/` — Halaman terkelompok per peran (`publik/`, `auth/`, `penghuni/`, `penjaga/`, `pemilik/`, `kebersihan/`).
   - `router/` — `AppRouter.jsx` dan `ProtectedRoute.jsx`.
   - `services/` — Klien HTTP Axios (`api.js`) dan pemanggil endpoint per modul (`akunService.js`, `kamarService.js`, `kebersihanService.js`, `kerusakanService.js`, `keuanganService.js`, `notifikasiService.js`, `penghuniService.js`).
   - `utils/` — Pembantu format dan kompresi (`formatMataUang.js`, `formatTanggal.js`, `ketersediaanKamar.js`, `kompresFoto.js`).
2. **Pemetaan Peran Frontend vs Database (`AuthContext.jsx`):**
   - Backend menyimpan peran dalam bahasa Indonesia (`pemilik`, `penjaga`, `penghuni`, `kebersihan`).
   - `AuthContext.jsx` memetakan peran ke kode frontend (`owner`, `staff`, `tenant`, `cleaner`) dan menyimpan JWT di `localStorage` (`token_alhamra`).
   - Setiap aplikasi dimuat, sesi diverifikasi ulang melalui `GET /api/v1/auth/me`.
3. **Interaksi & Komponen Wajib:**
   - Gunakan **`lucide-react`** untuk seluruh ikon antarmuka; dilarang memakai emoji sebagai ikon tombol/lencana.
   - Gunakan `SkeletonLoader` saat memuat data asinkron dan `ToastNotification` untuk umpan balik aksi.
   - Kompres foto sebelum unggah memakai `kompresFoto.js` agar efisien.
   - Seluruh warna dan tipografi wajib mengikuti token di `frontend/tailwind.config.js` dan `frontend/src/index.css`.

---

## 4. Aturan Teknis Backend (`backend/`)
1. **Arsitektur Modular + Layered (`Controller – Service – Repository`):**
   - Setiap fitur berada di `backend/src/modules/<fitur>/` dengan penamaan *dot-notation* Bahasa Indonesia:
     - `<fitur>.routes.js` — Definisi endpoint Express + middleware (`verifikasiToken`, `cekRole`, `uploadSatuFoto`, `validasi`).
     - `<fitur>.validasi.js` — Skema validasi Joi.
     - `<fitur>.controller.js` — Hanya menangani HTTP (`req`, `res`, status code, format JSON); **dilarang** menulis query SQL atau logika bisnis berat di controller.
     - `<fitur>.service.js` — Logika bisnis, aturan status, dan orkestrasi lintas modul. Komunikasi antar-modul hanya melalui `*.service.js`, **dilarang** memanggil `*.repository.js` milik modul lain secara langsung.
     - `<fitur>.repository.js` — Khusus kueri PostgreSQL (`pool.query` / `client.query`) dan interaksi Supabase Storage.
   - Komponen bersama di luar `modules/`:
     - `config/` — Koneksi PostgreSQL (`db.js` via `DATABASE_URL`) dan klien Supabase Storage (`supabase.js`).
     - `middlewares/` — `auth.js`, `batasLogin.js`, `uploadFoto.js`, `validasi.js`.
     - `services/` — Layanan lintas fitur / eksternal (`aiService.js`, `notifikasiService.js`).
     - `jobs/` — Penjadwal latar belakang (`pengingatJob.js`).
     - `utils/` — Utilitas tanggal zona waktu WIB (`tanggal.js`).
2. **Aturan Keamanan & Validasi:**
   - **Urutan Middleware Wajib:** `verifikasiToken` → `cekRole(...)` → `uploadSatuFoto(...)` (jika unggah berkas) → `validasi(schema)` → controller.
   - **JWT & Invalidasi Sesi:** Token menggunakan algoritma `HS256` dengan `JWT_SECRET` minimal 32 karakter. `verifikasiToken` selalu mengecek database (`is_active`, `role`, dan `password_diganti_pada`) agar perubahan role atau penggantian password langsung memutus sesi lama.
   - **Validasi Input:** Semua `req.body`, `req.query`, dan `req.params` wajib divalidasi dengan Joi sebelum menyentuh query SQL.
   - **Kueri Database:** Gunakan *parameterized query* (`$1, $2, ...`) melalui `pool.query` atau transaksi `client.query('BEGIN' ... 'COMMIT')`. Jangan pernah menggabungkan input pengguna langsung ke string SQL.
   - **Integrasi AI (`aiService.js`):** Layanan AI dipanggil melalui HTTP `fetch` ke `AI_SERVICE_URL` dengan header `X-API-Key` dan batas waktu (`AbortSignal.timeout`). Jika layanan AI gagal/timeout, backend **wajib** tetap berjalan dengan fallback aman (klasifikasi laporan memakai fallback/flag `perlu_ditinjau`, sedangkan chat mengembalikan HTTP 503 ramah).
3. **Penjadwal Latar Belakang (`pengingatJob.js`):**
   - Berjalan setiap 15 menit jika `JALANKAN_JOB` tidak bernilai `'false'`.
   - Pada lingkungan pengembangan lokal (laptop), setel `JALANKAN_JOB=false` di `backend/.env` agar tidak memicu pengiriman ganda dengan server produksi.

---

## 5. Manajemen Database (`backend/db/`)
- Skrip migrasi SQL disimpan berurutan di `backend/db/` dan dijalankan di Supabase SQL Editor secara idempoten (`IF NOT EXISTS`, `CREATE OR REPLACE`, `ON CONFLICT DO NOTHING`).
- Jangan menghapus data riwayat keuangan atau laporan secara fisik (*hard delete*); gunakan pembatalan lunak (`dibatalkan_pada`, `status = 'dibatalkan'`) untuk menjaga jejak audit.

---

## 6. Definisi Selesai
Sebuah perubahan dianggap selesai hanya jika:
- [ ] Frontend berhasil di-build (`cd frontend && npm run build`) tanpa error.
- [ ] Backend berjalan normal (`cd backend && npm run dev`) dan endpoint `GET /api/v1/health` mengembalikan status sukses terhubung ke database.
- [ ] Hak akses peran (`pemilik`, `penjaga`, `penghuni`, `kebersihan`) teruji sesuai matriks RBAC.
- [ ] Penamaan, pesan galat, dan dokumentasi konsisten berbahasa Indonesia.
