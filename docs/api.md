# API Documentation Kos Putri Alhamra

REST API Express dengan prefix `/api/v1`, disusun dari kode di `backend/src/modules/` (15 modul).

| Lingkungan | Base URL |
| --- | --- |
| Lokal | `http://localhost:3000/api/v1` |
| VM Azure (bersama) | `http://172.128.33.218:3000/api/v1` |
| Frontend Vercel | `https://kos-putri-alhamra.vercel.app/api/v1` (diteruskan ke VM lewat `frontend/vercel.json`) |

## 1. Aturan umum

- **Token:** header `Authorization: Bearer <token>` dari `POST /auth/login`, berlaku sesuai `JWT_EXPIRES_IN` (default 1 hari). Ganti password membatalkan semua token lama.
- **Role:** `pemilik`, `penjaga`, `penghuni`, `kebersihan`. Role dibaca ulang dari database di setiap permintaan.
- **Respons:** selalu `{ "sukses": true|false, "pesan": "...", "data": ... }`.
- **Validasi:** Joi; angka di body harus dikirim sebagai angka, field tak dikenal dibuang.

| Kode | Arti |
| --- | --- |
| 200 / 201 | Berhasil / data baru dibuat |
| 400 | Input tidak valid |
| 401 | Token tidak ada, salah, kedaluwarsa, atau password sudah diganti |
| 403 | Role tidak diizinkan |
| 404 | Data tidak ditemukan |
| 409 | Bentrok dengan data yang ada (email terpakai, tagihan sudah lunas) |
| 429 | Terlalu banyak percobaan |
| 500 | Kesalahan server |
| 502 / 503 | Gagal simpan ke Supabase Storage / layanan AI tidak tersedia |

| Batas permintaan | Nilai |
| --- | --- |
| `POST /auth/login` | 10 percobaan gagal per 15 menit per IP |
| `PATCH /auth/password` | 5 percobaan per 15 menit |
| `POST /chat` | 15 per menit dan 150 per hari per IP |
| `GET /faq` | 60 per menit per IP |
| `GET /prediksi/retensi` | 30 per menit per IP (dengan TTL cache server 3 menit; `?paksa=1` untuk bypass cache) |
| `POST /prediksi/kirim-ringkasan` | 5 per 5 menit per IP |
| Unggah foto | maks 5 MB per file; body JSON maks 8 MB |

## 2. Auth & Health

| Method | Path | Akses | Fungsi |
| --- | --- | --- | --- |
| GET | `/health` | Publik | Cek koneksi server dan database |
| POST | `/auth/login` | Publik | Login, mengembalikan token JWT |
| GET | `/auth/me` | Semua role | Profil akun yang sedang login |
| PATCH | `/auth/password` | Semua role | Ganti password, mengembalikan token baru |

- **Login:** body `{ "username": "<email>", "password": "..." }` → `data: { token, akun: { akun_id, username, nama, role } }`. Gagal: `401 Username atau password salah`; `429` setelah 10 kali gagal dalam 15 menit.
- **Ganti password:** body `{ "password_lama", "password_baru" }` (8–72 karakter) → `data: { token }` baru yang harus disimpan frontend.
- **Health:** `data: { jumlah }` (jumlah kamar) jika database terhubung, `500` jika tidak.

## 3. Laporan Kerusakan

Semua endpoint butuh token. Penghuni hanya melihat laporannya sendiri; pemilik dan penjaga melihat semua.

| Method | Path | Akses | Fungsi |
| --- | --- | --- | --- |
| GET | `/laporan` | Semua role login | Daftar laporan, filter `?status=` |
| GET | `/laporan/:id` | Pelapor, pemilik, penjaga | Detail laporan + foto + riwayat |
| POST | `/laporan/prediksi` | Semua role login | Pratinjau kategori & urgensi dari AI |
| POST | `/laporan` | Semua role login | Buat laporan baru (diklasifikasi AI) |
| PATCH | `/laporan/:id` | `penghuni` (pelapor) | Edit judul, deskripsi, lokasi selama `menunggu` |
| PATCH | `/laporan/:id/batal` | `penghuni` (pelapor) | Batalkan selama `menunggu` |
| POST | `/laporan/:id/foto` | Pelapor, penjaga | Unggah foto (multipart) |
| PATCH | `/laporan/:id/tugaskan` | `pemilik` | Tugaskan / pindahkan ke penjaga |
| PATCH | `/laporan/:id/status` | `penjaga` | Ubah status: diproses, selesai, ditolak |
| PATCH | `/laporan/:id/hasil` | `pemilik` | Terima hasil atau minta perbaikan ulang |
| PATCH | `/laporan/:id/kategori` | `pemilik`, `penjaga` | Koreksi kategori/prioritas AI |
| PATCH | `/laporan/:id/tinjau` | `pemilik`, `penjaga` | Konfirmasi tebakan AI sudah benar |
| GET | `/laporan/ringkasan` | `pemilik`, `penjaga` | Statistik per kategori, `?bulan=3\|6\|12` |
| GET | `/laporan/penjaga` | `pemilik` | Daftar penjaga aktif + beban tugas |
| GET | `/laporan/ai/status` | `pemilik` | Cek koneksi ke layanan AI |

- **Nilai:** status `menunggu`, `diproses`, `selesai`, `ditolak`, `dibatalkan`; kategori `plumbing`, `listrik`, `furnitur`, `kebersihan`, `lainnya`; prioritas `rendah`, `sedang`, `tinggi`, `darurat`.
- **Buat laporan:** `judul` (wajib, ≤100), `deskripsi` (wajib, 10–2000), `lokasi_detail`, `kamar_id` (opsional). AI mengisi kategori & prioritas; jika AI gagal, laporan tetap tersimpan dengan `perlu_ditinjau = true`. Laporan dengan prioritas `tinggi` maupun `darurat` otomatis mengirim notifikasi in-app ke pemilik dan seluruh penjaga aktif.
- **Foto:** `multipart/form-data`, field `foto` (JPEG/PNG/WebP ≤5 MB) dan `jenis` (`kerusakan`, `proses`, `hasil_perbaikan`). Foto `proses` dan `hasil_perbaikan` hanya untuk penjaga yang ditugaskan. Unggahan foto `kerusakan` pada laporan prioritas `tinggi`/`darurat` dan foto `hasil_perbaikan` otomatis diteruskan sebagai lampiran gambar (`foto_url`) ke Telegram/WhatsApp pengelola secara *fire-and-forget*.
- **Ubah status (penjaga):** `status` + `catatan`, `biaya_realisasi`, dan `alasan` (wajib jika `ditolak`). Laporan `selesai`, `ditolak`, `dibatalkan` terkunci.
- **Periksa hasil (pemilik):** `keputusan` `terima` atau `ulang` (`ulang` wajib `catatan`); `ulang` mengembalikan status ke `diproses`.
- **Koreksi / tinjau kategori:** hanya saat status `menunggu`.

## 4. Kebersihan

| Method | Path | Akses | Fungsi |
| --- | --- | --- | --- |
| GET | `/kebersihan/hari-ini` | `pemilik`, `penjaga`, `kebersihan` | Checklist area hari ini |
| GET | `/kebersihan/riwayat` | `pemilik`, `penjaga`, `kebersihan` | Riwayat, `?hari=1..90` (default 7) |
| POST | `/kebersihan/:kode` | `kebersihan` | Tandai area bersih + foto (multipart) |
| DELETE | `/kebersihan/:kode` | `kebersihan` | Batalkan tanda bersih hari ini |

- **Area:** saat ini hanya `lorong` (Area Tengah & Lorong).
- **Kirim:** `multipart/form-data`, `foto` wajib (≤5 MB) dan `catatan` opsional. Kirim ulang di hari yang sama menimpa laporan sebelumnya.
- **Respons:** checklist hari ini: `tanggal`, `area[]` (`kode`, `nama`, `selesai`, `foto`, `nama_petugas`, ...), `jumlah_selesai`, `total_area`.

## 5. Kamar & Penghuni

| Method | Path | Akses | Fungsi |
| --- | --- | --- | --- |
| GET | `/kamar` | `pemilik`, `penjaga` | Daftar kamar + penghuni aktif + jumlah laporan aktif |
| GET | `/penghuni` | `pemilik` | Daftar penghuni, `?status=aktif` (default) atau `keluar` |
| POST | `/penghuni` | `pemilik` | Tambah penghuni + akun + hunian |
| PATCH | `/penghuni/:id/keluar` | `pemilik` | Akhiri hunian dan nonaktifkan akun |
| POST | `/penghuni/:id/reset-password` | `pemilik` | Buat password sementara baru |

- **Tambah penghuni:** `nama`, `email` (jadi username login), `kamar_id`, `tanggal_masuk` (`YYYY-MM-DD`) wajib; `no_hp`, `asal_instansi`, `alamat_asal`, kontak darurat opsional. Respons `201` berisi `password_sementara` yang hanya muncul sekali. Gagal: `409` email terpakai, `400` kamar penuh atau dalam perbaikan.
- **Keluar:** body `tanggal_keluar`; akun dinonaktifkan, respons berisi jumlah `tagihan_belum_lunas`.
- **Reset password:** tanpa body, respons berisi `email` dan `password_sementara` baru.

## 6. Tagihan, Pembayaran & Keuangan

| Method | Path | Akses | Fungsi |
| --- | --- | --- | --- |
| GET | `/tagihan` | `pemilik`, `penghuni` | Daftar tagihan (penghuni hanya miliknya), `?status=` |
| GET | `/tagihan/:id` | `pemilik`, `penghuni` | Detail tagihan |
| POST | `/tagihan/terbitkan` | `pemilik` | Terbitkan tagihan jatuh tempo sekarang |
| POST | `/pembayaran/:tagihanId/bukti` | `penghuni` | Unggah bukti transfer |
| PATCH | `/pembayaran/:tagihanId/verifikasi` | `pemilik` | Setujui atau tolak bukti |
| GET | `/keuangan/transaksi` | `pemilik`, `penjaga` | Buku kas (penjaga hanya pengeluaran yang ia catat) |
| GET | `/keuangan/ringkasan` | `pemilik` | Total pemasukan, pengeluaran, saldo, status tagihan |
| GET | `/keuangan/tren` | `pemilik` | Rekap per bulan, `?bulan=2..36` |
| POST | `/keuangan/pengeluaran` | `pemilik`, `penjaga` | Catat pengeluaran |
| PATCH | `/keuangan/pengeluaran/:id/batalkan` | `pemilik` | Batalkan pengeluaran (soft delete) |
| GET | `/tarif` | `pemilik`, `penjaga` | Daftar tarif sewa |
| GET | `/tarif/hitung` | `pemilik` | Pratinjau harga |
| PATCH | `/tarif/kamar/:kamarId/ac` | `pemilik` | Ubah status AC kamar |
| PATCH | `/tarif/hunian/:hunianId/paket` | `pemilik` | Ubah paket durasi (1, 2, 3, 6 bulan) |
| GET / PUT | `/pengingat/pengaturan` | `pemilik` | Lihat / simpan pengaturan pengingat |
| POST | `/pengingat/kirim` | `pemilik` | Kirim pengingat manual |

- **Unggah bukti:** `bukti_transfer_url` berupa data URL base64 gambar (≤5 MB) + `catatan_penghuni` opsional. Disimpan di bucket `bukti-bayar`. Gagal `409` jika tagihan sudah lunas atau bukti sebelumnya masih menunggu.
- **Verifikasi:** `aksi` `SETUJUI` atau `TOLAK` (+ `alasan_penolakan` wajib). `SETUJUI` melunasi tagihan dan mencatat kas masuk.
- **Pengeluaran:** `kategori` (`listrik_air`, `gaji_staff`, `perbaikan`, `kebersihan`, `lain_lain`), `nominal` > 0, `keterangan`, `tanggal_transaksi`. Pembatalan wajib `alasan` dan tidak menghapus data.

## 7. Chat, FAQ & Notifikasi

| Method | Path | Akses | Fungsi |
| --- | --- | --- | --- |
| POST | `/chat` | Publik (token opsional) | Kirim pertanyaan ke asisten AI |
| GET | `/chat/:sessionId` | Publik | Riwayat 50 pesan terakhir satu sesi |
| GET | `/faq` | Publik | Daftar FAQ aktif |
| GET | `/notifikasi` | Semua role login | 30 notifikasi terbaru + jumlah belum dibaca |
| PATCH | `/notifikasi/:id/baca` | Semua role login | Tandai satu notifikasi dibaca |
| PATCH | `/notifikasi/baca-semua` | Semua role login | Tandai semua dibaca |

- **Chat:** body `{ "pesan", "session_id" }` (pesan ≤1000, session_id 16–64 karakter) → `data: { jawaban, sumber, ditolak }`. Bila pesan menanyakan ketersediaan kamar kosong, backend otomatis menyuntikkan ringkasan kamar kosong *real-time* non-PII dari PostgreSQL ke field `konteks_dinamis` pada layanan AI (gagal query DB tidak menggagalkan chat). `503` jika AI tidak tersedia.
- **Notifikasi:** `data: { notifikasi[] (judul, pesan, tipe, is_read, created_at, tautan), jumlah_belum_dibaca }`, dibuat otomatis oleh backend.

## 8. Layanan AI (FastAPI)

Backend memanggil layanan AI terpisah dengan header `X-API-Key` (`AI_SERVICE_KEY`). Swagger bawaan FastAPI tersedia di `<AI_SERVICE_URL>/docs`.

| Endpoint AI | Dipanggil dari | Kegunaan |
| --- | --- | --- |
| `GET /health` | `GET /laporan/ai/status` | Cek layanan hidup (`models_loaded`, `rag_ready`, `faq_count`, `gemini_model`) |
| `POST /api/v1/laporan` | `POST /laporan`, `POST /laporan/prediksi` | Klasifikasi kategori & urgensi + explainable `alasan` |
| `POST /api/v1/chat` | `POST /chat` | Jawaban chatbot RAG (termasuk `konteks_dinamis` kamar kosong real-time) + routing aman `intent:laporan` / `intent:tagihan` |
| `POST /api/v1/intent` | Tidak dipakai backend | Niat pesan untuk WhatsApp/Telegram (dukung foto+caption, perintah admin `/status`, & alert darurat Telegram+WA saat `urgensi=tinggi`) |
| `POST /api/v1/prediksi` | `GET /prediksi/retensi` (`pemilik`) | Prediksi risiko retensi penghuni aktif beserta `faktor_risiko` (cache TTL 3 menit, `?paksa=1` untuk muat segar) |
| `POST /api/v1/notifikasi/kirim` | `POST /laporan`, `POST /laporan/:id/foto`, `PATCH /laporan/:id/status`, `POST /pembayaran/:tagihanId/bukti`, `POST /prediksi/kirim-ringkasan` | Gateway notifikasi proaktif non-blocking ke Telegram & WhatsApp (mendukung `foto_url`, stempel waktu otomatis `WIB` sampai detik, tombol inline Telegram untuk URL publik, & cooldown deduplikasi 60 detik) |

Backend memetakan jawaban AI: `air` → `plumbing`, `urgensi` → `prioritas`, `keyakinan` → `confidence`. Endpoint `GET /prediksi/retensi` (khusus `pemilik`, mendukung `?paksa=1` untuk melewati cache 3 menit dan menyertakan `dari_cache`) menggabungkan fitur penghuni aktif dari PostgreSQL dengan skor risiko batch (`skor_risiko`, `risiko`, `perlu_ditinjau`, `data_lengkap`, `faktor_risiko`, serta `ringkasan` & status `ai_tersedia`), sementara `POST /prediksi/kirim-ringkasan` (khusus `pemilik`) mengirim ringkasan penghuni berisiko tinggi ke Telegram/WA pemilik. Pengaturan `.env`: `AI_SERVICE_URL`, `AI_SERVICE_KEY`, `AI_SERVICE_TIMEOUT_MS` (disarankan 30000), `AI_CHAT_TIMEOUT_MS`, `AI_PREDIKSI_TIMEOUT_MS` (default 30000).
