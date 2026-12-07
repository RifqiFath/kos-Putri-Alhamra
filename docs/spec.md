# Spesifikasi Teknis & Produk (spec.md)
## Platform Pengelolaan Operasional, Kebersihan, Keuangan, & Layanan AI Kos Putri Alhamra

> **Identitas Proyek:** Capstone Project ASAH 2026 — Tim **A26-CS136**  
> **Versi Dokumen:** `v3.0.0` (Sinkronisasi Implementasi Full-Stack & AI)  
> **Target Pengguna:** Pemilik Kos (`pemilik`/`owner`), Penjaga Kos (`penjaga`/`staff`), Petugas Kebersihan (`kebersihan`/`cleaner`), Penghuni Kos (`penghuni`/`tenant`), dan Pengunjung Publik (*Guest*)  
> **Dokumen Pendukung:** [`agent.md`](./agent.md) | [`styleguide.md`](./styleguide.md)

---

## 1. Ringkasan Sistem & Arsitektur Menyeluruh

**Kos Putri Alhamra** adalah platform web *full-stack* untuk mengelola hunian kos putri milik Bapak Yusuf di Jl. Buraq, Simpang Baru, Binawidya, Kota Pekanbaru (20 kamar: 16 Tipe Sendiri dan 4 Tipe Berdua, dengan opsi kamar non-AC maupun ber-AC).

### 1.1 Tumpukan Teknologi (*Tech Stack*)
| Lapisan | Teknologi & Pustaka | Lokasi |
|---|---|---|
| **Frontend SPA** | React 19, Vite 8, Tailwind CSS 3.4, React Router DOM 7, Axios, Lucide React, Recharts 3 | `frontend/` |
| **Backend API** | Node.js, Express 5, `jsonwebtoken` (HS256), `bcryptjs`, Joi, Multer, `express-rate-limit` | `backend/` |
| **Database & Storage** | PostgreSQL via `pg` (Supabase Session Pooler) & Supabase Storage (`foto-laporan`, `bukti-bayar`) | `backend/db/` |
| **Layanan AI (Eksternal)** | FastAPI Microservice (`AI_SERVICE_URL`): Klasifikasi Laporan (LinearSVC) & Chatbot RAG (Gemini) | `backend/src/services/aiService.js` |

### 1.2 Diagram Alur Arsitektur
```text
Browser (React SPA - frontend/)
   │
   ├─► Publik (/ , /kamar) ──► POST /api/v1/chat ──► FastAPI RAG (Gemini)
   │                                              └──► PostgreSQL (riwayat_chat)
   │
   └─► Terautentikasi (JWT Bearer Token)
          │
          ▼
     Express 5 API (backend/src/server.js)
       ├── Auth & Rate Limit (auth.js, batasLogin.js)
       ├── Validasi Joi + Multer (maks 5 MB JPG/PNG/WEBP)
       ├── Layanan Bisnis:
       │     ├── aiService.js ──────► FastAPI Classifier (LinearSVC + cache 10 mnt)
       │     ├── tagihanService.js ─► Perhitungan Tarif (AC/Non-AC + Paket 1/2/3/6 bln)
       │     ├── pengingatService.js ► Notifikasi Jatuh Tempo (unik per hari WIB)
       │     └── rekapBulananService.js ► Agregasi Pemasukan, Pengeluaran, Saldo
       ├── Cron Job (pengingatJob.js setiap 15 menit)
       └── Persistensi:
             ├── PostgreSQL (Supabase)
             └── Supabase Storage (foto-laporan, bukti-bayar)
```

---

## 2. Peran Pengguna & Matriks Hak Akses (RBAC)

Backend menyimpan role dalam bahasa Indonesia dan memetakannya ke role frontend di `AuthContext.jsx`:

| Peran DB | Peran Frontend | Rute Utama | Ringkasan Hak Akses |
|---|---|---|---|
| `pemilik` | `owner` | `/pemilik` | Kontrol penuh: keuangan, verifikasi bayar, tarif & AC kamar, kelola penghuni, penugasan & pemeriksaan hasil perbaikan, laporan kebersihan, prediksi retensi AI, pengaturan pengingat. |
| `penjaga` | `staff` | `/penjaga` | Menangani laporan kerusakan (ubah status `diproses`/`selesai`/`ditolak`, unggah foto, koreksi/tinjau kategori AI), membuat laporan kerusakan, mencatat pengeluaran operasional, melihat data kamar & tarif, memantau checklist kebersihan. |
| `kebersihan` | `cleaner` | `/kebersihan` | Mengisi dan membatalkan checklist kebersihan harian per area (`dapur`, `jemuran`, `parkir`, `gerbang`) wajib disertai foto bukti, serta melihat riwayat kebersihan pribadi. |
| `penghuni` | `tenant` | `/penghuni` | Membuat/mengedit/membatalkan laporan kerusakan pribadi, mengunggah foto kerusakan, melihat tagihan pribadi, mengunggah bukti bayar sewa, melihat notifikasi & ganti password. |
| *Publik* | *Guest* | `/`, `/kamar`, `/login` | Melihat landing page & katalog ketersediaan kamar, berinteraksi dengan chatbot AI publik, serta login menggunakan username & password. |

---

## 3. Alur Proses Bisnis Utama (*End-to-End Workflows*)

### 3.1 Autentikasi & Keamanan Sesi
1. Pengguna login di `/login` via `POST /api/v1/auth/login` (dibatasi `batasLogin`: maks 10 gagal/15 menit/IP).
2. Backend memverifikasi password (`bcryptjs`), membuat JWT HS256 (`buatToken`), dan mengembalikan token + profil akun.
3. Frontend menyimpan token di `localStorage` (`token_alhamra`) dan mengirimkannya di header `Authorization: Bearer <token>`.
4. Setiap request terproteksi melewati `verifikasiToken` yang mengecek `akun.is_active`, `akun.role`, dan `akun.password_diganti_pada` (diisi otomatis oleh trigger SQL `trg_akun_password_diganti`). Jika password baru saja diganti atau di-reset pemilik, semua token lama otomatis ditolak (`401`).

### 3.2 Pelaporan Kerusakan, Klasifikasi AI & Verifikasi Hasil
1. **Pembuatan & Pratinjau AI:** Saat penghuni atau penjaga mengetik deskripsi kerusakan, frontend dapat memanggil `POST /api/v1/laporan/prediksi` yang diteruskan ke FastAPI (`/api/v1/laporan`) dengan cache memori 10 menit.
2. **Penyimpanan & Fallback:** Saat laporan dikirim (`POST /api/v1/laporan`), jika layanan AI gagal/timeout, laporan tetap tersimpan menggunakan fallback dan ditandai `perlu_ditinjau = TRUE`.
3. **Unggah Foto:** Foto kerusakan diunggah ke `POST /api/v1/laporan/:id/foto` (Multer maks 5 MB → Supabase Storage bucket `foto-laporan`).
4. **Penugasan & Pengerjaan:** Pemilik dapat menugaskan penjaga (`PATCH /api/v1/laporan/:id/tugaskan`). Penjaga memperbarui status (`PATCH /api/v1/laporan/:id/status`: `diproses`, `selesai`, `ditolak`) serta dapat mengoreksi atau mengonfirmasi kategori AI (`PATCH /:id/kategori`, `PATCH /:id/tinjau`).
5. **Pemeriksaan Hasil oleh Pemilik:** Setelah penjaga menandai `selesai`, pemilik memeriksa hasilnya (`PATCH /api/v1/laporan/:id/hasil`) untuk menyatakan **Hasil Diterima** (`hasil_diterima_pada`) atau meminta **Perbaikan Ulang** (status kembali ke `diproses` dan tercatat di `riwayat_laporan`).

### 3.3 Tagihan, Tarif Dinamis, Pembayaran & Pengingat Otomatis
1. **Tarif & Paket Hunian:** Harga sewa ditentukan berdasarkan kombinasi `ac` (`true`/`false`), `tipe` (`sendiri`/`berdua`), `berlaku_mulai` sesuai **tanggal masuk** penghuni, serta `durasi_bayar_bulan` (`1`, `2`, `3`, atau `6` bulan) beserta potongan diskon di tabel `tarif_diskon`.
2. **Penerbitan Tagihan:** Dijalankan otomatis oleh `pengingatJob.js` setiap 15 menit (jendela 7 hari sebelum jatuh tempo) atau manual oleh pemilik via `POST /api/v1/tagihan/terbitkan`.
3. **Pembayaran & Verifikasi:**
   - Penghuni mengunggah bukti transfer via `POST /api/v1/pembayaran/:tagihanId/bukti`. Indeks unik `uq_pembayaran_menunggu_per_tagihan` menjamin maksimal 1 pembayaran `menunggu_verifikasi` per tagihan.
   - Pemilik memverifikasi (`PATCH /api/v1/pembayaran/:tagihanId/verifikasi`) dengan aksi `setujui` (otomatis melunasi tagihan dan mencatat kas masuk) atau `tolak` disertai alasan.
4. **Pengeluaran & Rekap Keuangan:** Pemilik dan penjaga mencatat pengeluaran (`POST /api/v1/keuangan/pengeluaran`); hanya pemilik yang dapat membatalkan pengeluaran (`PATCH /:id/batalkan`, *soft delete* dengan `dibatalkan_pada`, `dibatalkan_oleh`, `alasan_pembatalan`). Rekap dan tren bulanan tersedia melalui `GET /api/v1/keuangan/ringkasan` dan `GET /api/v1/keuangan/tren`.
5. **Pengingat Otomatis:** `pengingatJob.js` menandai tagihan lewat jatuh tempo dan mengirim notifikasi aplikasi sesuai konfigurasi `pengaturan_pengingat`, dengan indeks `uq_pengingat_log_per_hari` untuk mencegah duplikasi pengingat pada hari WIB yang sama.

### 3.4 Kebersihan Harian
1. Petugas kebersihan membuka `/kebersihan` (`GET /api/v1/kebersihan/hari-ini`) dan mengirim laporan per kode area (`dapur`, `jemuran`, `parkir`, `gerbang`) melalui `POST /api/v1/kebersihan/:kode` wajib dengan foto bukti (disimpan di Supabase Storage dan tabel `kontrol_kebersihan`).
2. Jika ada kesalahan kirim di hari yang sama, petugas dapat membatalkan via `DELETE /api/v1/kebersihan/:kode`.
3. Penjaga dan pemilik dapat memantau status hari ini serta riwayat kebersihan (`/kebersihan/riwayat`).

### 3.5 Chatbot Publik (RAG)
1. Pengunjung di landing page (`/`) berinteraksi dengan `TombolChatbotMelayang` → `JendelaChatbot`.
2. Pesan dikirim ke `POST /api/v1/chat` (rate limit: 15 pesan/menit & 150 pesan/hari per IP).
3. Backend mengambil 10 riwayat pesan terakhir sesi tersebut dari tabel `riwayat_chat`, menyimpan pesan pengguna, memanggil FastAPI `/api/v1/chat`, lalu menyimpan jawaban bot ke database. Riwayat sesi dapat dimuat ulang lewat `GET /api/v1/chat/:sessionId`.

---

## 4. Skema Database Utama (PostgreSQL / Supabase)
Entitas inti dan migrasi (`backend/db/`):
- `akun` (`akun_id`, `username`, `password`, `nama`, `role` CHECK `penghuni|penjaga|pemilik|kebersihan`, `is_active`, `password_diganti_pada`)
- `kamar` (`kamar_id`, `nomor_kamar`, `tipe`, `ac` boolean)
- `hunian` (`hunian_id`, `kamar_id`, `akun_id`, `tanggal_masuk`, `tanggal_keluar`, `durasi_bayar_bulan` CHECK `1|2|3|6`)
- `tarif` & `tarif_diskon` (harga sewa berbasis AC, tipe, `berlaku_mulai`, `durasi_diizinkan`, dan potongan paket)
- `laporan`, `riwayat_laporan`, `riwayat_klasifikasi` (tiket kerusakan, `perlu_ditinjau`, `hasil_diterima_pada`, `hasil_diterima_oleh`, log timeline, dan log prediksi AI)
- `kontrol_kebersihan` (`kontrol_id`, `tanggal`, `area`, `petugas_id`, `dicek_pada`, `catatan`, `foto`, UNIQUE `(tanggal, area)`)
- `tagihan`, `pembayaran`, `pengeluaran` (status tagihan, `jumlah_bulan`, `harga_per_bulan`, `potongan_per_bulan`, `bukti_bayar` text, pembatalan pengeluaran lunak)
- `notifikasi`, `pengaturan_pengingat`, `pengingat_log`
- `riwayat_chat` (`session_id`, `sender`, `pesan`, `akun_id`, `created_at`)

---

## 5. Daftar Endpoint API Backend (`/api/v1`)

| Modul | Method & Path | Akses Peran | Fungsi |
|---|---|---|---|
| **System** | `GET /` & `GET /api/v1/health` | Publik | Cek status server & koneksi database (`SELECT COUNT(*) FROM kamar`) |
| **Auth** | `POST /api/v1/auth/login` | Publik (Rate Limit) | Login username & password, menghasilkan JWT |
| | `GET /api/v1/auth/me` | Semua Login | Mengambil profil akun aktif dari token |
| | `PATCH /api/v1/auth/password` | Semua Login (Rate Limit) | Ganti password & invalidasi sesi lama |
| **Laporan** | `GET /api/v1/laporan` & `GET /:id` | Semua Login (terfilter peran) | Daftar & detail laporan beserta timeline |
| | `GET /api/v1/laporan/penjaga` | `pemilik` | Daftar penjaga untuk penugasan |
| | `GET /api/v1/laporan/ai/status` | `pemilik` | Cek kesehatan layanan FastAPI AI |
| | `GET /api/v1/laporan/ringkasan` | `pemilik`, `penjaga` | Data ringkasan/grafik laporan |
| | `POST /api/v1/laporan/prediksi` | `penghuni`, `penjaga` | Pratinjau klasifikasi AI sebelum submit |
| | `POST /api/v1/laporan` | `penghuni`, `penjaga` | Buat laporan kerusakan baru |
| | `PATCH /api/v1/laporan/:id` & `PATCH /:id/batal` | `penghuni` | Edit atau batalkan laporan berstatus `menunggu` |
| | `POST /api/v1/laporan/:id/foto` | `penghuni`, `penjaga` | Unggah foto kerusakan/perbaikan (Multer → Supabase) |
| | `PATCH /api/v1/laporan/:id/tugaskan` | `pemilik` | Tugaskan / pindahkan penjaga |
| | `PATCH /api/v1/laporan/:id/status` | `penjaga` | Ubah status (`diproses`, `selesai`, `ditolak`) |
| | `PATCH /api/v1/laporan/:id/hasil` | `pemilik` | Terima hasil atau minta perbaikan ulang |
| | `PATCH /api/v1/laporan/:id/kategori` & `PATCH /:id/tinjau` | `pemilik`, `penjaga` | Koreksi atau konfirmasi kategori AI |
| **Kebersihan** | `GET /api/v1/kebersihan/hari-ini` & `GET /riwayat` | `pemilik`, `penjaga`, `kebersihan` | Checklist harian & riwayat kebersihan |
| | `POST /api/v1/kebersihan/:kode` & `DELETE /:kode` | `kebersihan` | Kirim foto bukti bersih per area / batalkan hari ini |
| **Kamar & Penghuni** | `GET /api/v1/kamar` | `pemilik`, `penjaga` | Daftar kamar dan status hunian |
| | `GET /api/v1/penghuni`, `POST /`, `PATCH /:id/keluar`, `POST /:id/reset-password` | `pemilik` | Kelola penghuni, akhiri hunian, reset password |
| **Tagihan & Bayar** | `GET /api/v1/tagihan` & `GET /:id` | `pemilik`, `penghuni` | Daftar & detail tagihan sewa |
| | `POST /api/v1/tagihan/terbitkan` | `pemilik` | Terbitkan tagihan periode berjalan secara manual |
| | `POST /api/v1/pembayaran/:tagihanId/bukti` | `penghuni` | Unggah bukti transfer pembayaran |
| | `PATCH /api/v1/pembayaran/:tagihanId/verifikasi` | `pemilik` | Setujui atau tolak bukti pembayaran |
| **Keuangan & Tarif** | `POST /api/v1/keuangan/pengeluaran` | `pemilik`, `penjaga` | Catat pengeluaran operasional harian |
| | `PATCH /api/v1/keuangan/pengeluaran/:id/batalkan` | `pemilik` | Batalkan catatan pengeluaran |
| | `GET /api/v1/keuangan/transaksi` | `pemilik`, `penjaga` | Daftar mutasi transaksi kas |
| | `GET /api/v1/keuangan/ringkasan` & `GET /tren` | `pemilik` | Ringkasan laba rugi & tren keuangan |
| | `GET /api/v1/tarif` | `pemilik`, `penjaga` | Daftar tarif & paket bayar |
| | `GET /api/v1/tarif/hitung`, `PATCH /kamar/:kamarId/ac`, `PATCH /hunian/:hunianId/paket` | `pemilik` | Pratinjau tarif, ubah status AC kamar, ubah paket bayar |
| **Pengingat & Notif** | `GET /api/v1/pengingat/pengaturan`, `PUT /pengaturan`, `POST /kirim` | `pemilik` | Pengaturan & pemicu manual pengingat jatuh tempo |
| | `GET /api/v1/notifikasi`, `PATCH /baca-semua`, `PATCH /:id/baca` | Semua Login | Daftar notifikasi & tandai sudah dibaca |
| **Chat AI** | `POST /api/v1/chat` & `GET /api/v1/chat/:sessionId` | Publik (Rate Limit) | Kirim pertanyaan ke chatbot RAG & ambil riwayat sesi |
