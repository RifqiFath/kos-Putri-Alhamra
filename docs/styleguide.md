# styleguide.md — Panduan Gaya Kos Putri Alhamra

> Panduan UI/UX, identitas visual, dan suara bahasa untuk website publik serta panel operasional **Kos Putri Alhamra**.

---

## 1. Identitas Visual & Palet Warna (`frontend/tailwind.config.js`)
Palet warna diambil dari karakter fisik bangunan Kos Putri Alhamra agar tampil hangat, bersih, dan memiliki kontras yang baik:

| Nama Token | Hex Code | Penggunaan Utama |
|---|---|---|
| `marun` / `cokelat-marun` | `#682D2B` | Judul utama, tombol aksi primer, item navigasi aktif, merek utama |
| `kuning-mas` / `warm-ochre` | `#E3BD67` | Aksen sorotan, ikon kontras di atas latar marun, highlight pilihan |
| `terakota` / `cokelat-terakota` | `#A85A52` | Label subbagian, teks sekunder penekanan, ikon pendukung |
| `cokelat-tua` / `dark-chestnut` | `#4A2E2B` | Teks isi utama, footer gelap, elemen kontras tinggi |
| `latar` | `#F8FAF9` | Latar belakang utama aplikasi dan bidang pemisah *zebra striping* |
| `permukaan` | `#FFFFFF` | Latar kartu, panel formulir, modal, dan navbar |
| `garis` | `#E2E8E6` | Garis pemisah tipis dan batas kartu |

---

## 2. Tipografi & Suara Bahasa
- **Font Utama:** `Plus Jakarta Sans` (dimuat via Google Fonts dengan fallback sistem *sans-serif*).
- **Hierarki Tipografi:**
  - Judul halaman/seksi menggunakan bobot tegas (`font-black` / `font-bold`) dengan warna `marun` dan `tracking-tight`.
  - Teks isi menggunakan warna `cokelat-tua` dengan opasitas terukur (`text-cokelat-tua/75` hingga `/85`) dan jarak baris yang lapang (`leading-relaxed`).
- **Suara Bahasa:**
  - Sapaan hangat memakai kata **"kamu"** di area publik dan penghuni.
  - Bahasa Indonesia yang jelas, ringkas, langsung ke inti fungsi, tanpa istilah teknis membingungkan pada pesan galat.

---

## 3. Prinsip Desain & Tata Letak (*Clean Editorial & Soft Bento*)
1. **Hindari *Card Fatigue* & Badge Berlebihan:**
   - Pada *landing page*, pisahkan antar bagian dengan pergantian permukaan latar (`bg-latar` vs `bg-permukaan`) dan spasi vertikal yang lega (`py-24 lg:py-32`), bukan membungkus semua teks dalam kotak berborder tipis.
   - Jangan menumpuk *badge pill* dekoratif di atas setiap judul bagian; gunakan tipografi judul dan subjudul yang kuat.
   - Kartu yang sejenis (seperti kartu pilihan tipe kamar) wajib memiliki struktur visual yang seragam dan hanya dibedakan oleh datanya.
2. **Logo & Identitas Merek:**
   - Gunakan logo resmi (`logo-alhamra.png` / `logo.svg`) secara bersih tanpa kotak pembungkus dan tanpa teks nama kos berulang di sampingnya karena teks sudah menyatu dalam logo.
   - Tab peramban menggunakan ikon resmi (`icon.svg`, `favicon-32.png`, `apple-touch-icon.png`).
3. **Komponen Standar (`frontend/src/index.css`):**
   - **Kartu (`.kartu-bento`):** Sudut membulat (`rounded-2xl` / `rounded-3xl`), latar `permukaan`, batas `garis`, dan bayangan halus (`shadow-sm`) dengan transisi hover lembut.
   - **Tombol (`.tombol-marun`, `.tombol-kuning`, `.tombol-garis`):** Mempunyai efek tekan (`active:scale-[0.98]`), `cursor-pointer`, dan fokus jelas (`focus-visible:ring-2`).
   - **Ikon:** Wajib menggunakan `lucide-react`. Dilarang menggunakan emoji sebagai ikon tombol atau status.
4. **Umpan Balik & Interaksi:**
   - **Skeleton Loader (`SkeletonLoader.jsx`):** Ditampilkan saat data asinkron sedang dimuat dari API.
   - **Toast Notification (`ToastNotification.jsx`):** Notifikasi ringkas di sudut kanan atas untuk status sukses, peringatan, dan galat.
   - **Lonceng Notifikasi (`LoncengNotifikasi.jsx`):** Panel notifikasi di bilah atas dasbor untuk pengingat tagihan dan pembaruan laporan.
   - **Chatbot Mengambang (`TombolChatbotMelayang.jsx` & `JendelaChatbot.jsx`):** Tampil di pojok kanan bawah khusus di halaman beranda (`/`), awalnya ringkas berupa tombol ikon bulat dan melebar saat di-hover.
   - **Empty State:** Saat data kosong (belum ada laporan, tagihan, atau pengeluaran), tampilkan pesan kosong yang jelas dan terarah tanpa mengisi data fiktif.
5. **Aksesibilitas & Gerak:**
   - Hormati preferensi sistem pengguna melalui `@media (prefers-reduced-motion: reduce)` di `frontend/src/index.css`.
   - Jaga kontras teks minimal 4.5:1 dan pastikan tidak ada *horizontal overflow* di desktop maupun ponsel.
