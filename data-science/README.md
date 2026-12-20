# Data Science - Kos Putri Alhamra (Tim A26-CS136)

**Penanggung jawab:** Muhammad Rifqi Fathurrahman (DS308B6Y1251), Data Science Specialist
**UMKM:** Kos Putri Alhamra (pemilik: Pak Yusuf)
**Versi paket data:** v2.1.2
**Tanggal acuan data:** 27 November 2026

> **Penting:** semua data transaksi di folder ini adalah **data dummy berlabel**, dibangkitkan oleh skrip dengan aturan asumsi tim (seed 42), bukan data asli UMKM. Data primer dari pemilik hanya **jumlah kamar, tipe kamar, harga, dan penjaga kos (satu orang)**; aturan operasional (harga baru, jatuh tempo, bahan FAQ) juga dari pemilik, tetapi berupa informasi, bukan data transaksi. Pola, temuan, dan skor model berasal dari aturan yang ditanam saat data dibuat, sehingga dibaca sebagai **contoh alur analisis** yang harus divalidasi dengan data asli sebelum dipakai untuk keputusan.

## Daftar isi
1. Peran data dalam solusi
2. Pertanyaan bisnis
3. Struktur folder
4. Cara menjalankan
5. Sumber data dan cara pembuatan dummy
6. Aturan bisnis yang dipakai
7. Wrangling (gathering, assessing, cleaning)
8. EDA, temuan, dan rekomendasi
9. Validasi data dan hasil analisis
10. Model prediksi perpanjangan sewa
11. Dasbor
12. Panduan pemakaian data untuk Full-Stack dan AI Engineer
13. Catatan hasil uji
14. Perubahan dari rencana dan kendala
15. Keterbatasan
16. Pemetaan checklist Main/Side Quest ke bukti
17. Sumber dan pustaka

## 1. Peran data dalam solusi
1. **Keuangan:** ringkasan pemasukan, pengeluaran, dan saldo bersih per bulan, serta daftar tagihan belum lunas untuk pemilik.
2. **Operasional:** pola laporan kerusakan dan lama penyelesaiannya per prioritas.
3. **Retensi:** skor risiko penghuni tidak memperpanjang sewa sebagai peringatan dini sebelum kontrak berakhir, beserta faktor pendorongnya.
4. **Pendukung tim lain:** paket data sesuai skema database untuk Full-Stack, dan dataset teks serta fitur model untuk AI Engineer.

## 2. Pertanyaan bisnis
| No | Pertanyaan | Dijawab di |
| :-- | :-- | :-- |
| 1 | Bagaimana tren pemasukan, pengeluaran, dan saldo bersih per bulan, dan kategori pengeluaran mana yang terbesar? | EDA bagian 1 |
| 2 | Kategori kerusakan apa yang paling sering dilaporkan, dan berapa lama penyelesaiannya per prioritas? | EDA bagian 2 |
| 3 | Apakah keterlambatan bayar berbeda antar tipe kamar (AC Berdua, NonAC, NonAC Berdua)? | EDA bagian 3 |
| 4 | Faktor apa yang berkaitan dengan keputusan penghuni memperpanjang sewa? | EDA bagian 4, model |

Keterkaitan telat bayar atau banyak laporan dengan tidak memperpanjang adalah **asumsi tim**, bukan fakta UMKM.

## 3. Struktur folder
```
data-science/
├── README.md
├── requirements.txt
├── .gitignore
├── notebooks/
│   ├── 02_wrangling.ipynb      # data_raw -> data_wrangled (+ validasi + cocokkan dengan kunci jawaban)
│   ├── 03_eda.ipynb            # data_wrangled -> docs/temuan.csv + figur/
│   └── 04_model.ipynb          # dataset prediksi -> model/ + skor penghuni aktif
├── scripts/
│   ├── buat_data_raw.py        # membuat data_raw (dikotori) dari tabel bersih, seed 42
│   ├── kerangka_dictionary.py  # membuat/menyegarkan docs/data_dictionary.xlsx
│   └── buat_data_halaman_analisis.py  # membuat serah_terima_fs/analisis_temuan.json
├── docs/
│   ├── data_dictionary.xlsx    # kamus kolom
│   └── temuan.csv              # temuan + rekomendasi untuk dasbor
├── dashboard/                  # dasbor Streamlit (app.py)
├── db_seed/                    # paket data untuk Full-Stack (CSV per tabel + seed.sql)
├── data_ai/                    # data model dan teks untuk AI Engineer
├── data_raw/                   # bahan latihan wrangling (sengaja kotor)
├── data_clean/                 # kunci jawaban: tabel bersih (hanya untuk evaluasi wrangling)
├── data_wrangled/              # hasil wrangling + log + hasil validasi
├── kunci/                      # daftar kotoran yang disuntikkan
├── model/                      # model, model_info.json, metrik, skor penghuni aktif
├── serah_terima_fs/            # keluaran untuk halaman analisis (analisis_temuan.json)
└── figur/                      # gambar EDA dan model (PNG)
```

## 4. Cara menjalankan
Python 3.12 (versi pustaka di `requirements.txt`).
```bash
pip install -r requirements.txt
jupyter lab                      # jalankan dari folder data-science/ agar path relatif benar
```
Jalankan notebook **berurutan**: `02_wrangling.ipynb` -> `03_eda.ipynb` -> `04_model.ipynb` (Run All). Dasbor dijalankan setelah ketiganya (membaca `data_wrangled/`, `docs/temuan.csv`, dan `model/`):
```bash
streamlit run dashboard/app.py
```
`data_raw/`, `data_clean/`, dan `kunci/` sudah disertakan. Untuk membuatnya ulang dari `db_seed/` dan `data_ai/` (hasil identik karena seed tetap):
```bash
python scripts/buat_data_raw.py
python scripts/kerangka_dictionary.py    # opsional: segarkan kamus kolom
```

Alur data:
```
db_seed/ + data_ai/ --buat_data_raw.py--> data_raw/ (kotor)  +  data_clean/ (kunci jawaban)  +  kunci/
data_raw/ --02_wrangling--> data_wrangled/ --03_eda--> docs/temuan.csv, figur/
data_wrangled/ + data_ai/ --04_model--> model/ (model, info, metrik, skor penghuni aktif)
```

## 5. Sumber data dan cara pembuatan dummy

### 5.1 Label sumber
| Data | Sumber |
| :-- | :-- |
| Jumlah kamar (20), tipe kamar, harga, penjaga (1 orang) | **Pemilik (Pak Yusuf)** |
| Aturan harga, jatuh tempo, aturan kos, bahan FAQ | Pemilik, sebagai informasi bisnis |
| Penghuni, tagihan, pembayaran, laporan, pekerjaan, pengeluaran, akun | **Dummy** (dibangkitkan skrip) |
| Teks laporan dan teks intent | **Dummy** (ditulis tim dan Claude; kolom `sumber` = `dummy_awal` atau `dummy_tambahan`) |
| `data_raw/` | Dummy yang **sengaja dikotori** oleh `buat_data_raw.py` |

Tidak ada data pribadi: username berupa email dummy `@example.com`, kata sandi hanya placeholder `GANTI_DENGAN_HASH_DARI_BACKEND`, dan `bukti_bayar` hanya path dummy tanpa berkas.

### 5.2 Cara pembuatan
- Periode 1 Januari 2021 sampai 27 November 2026. Satu kamar dihuni bergantian, satu penghuni aktif per kamar.
- Kontrak 6 bulan (asumsi tim). Tiap akhir kontrak adalah satu keputusan memperpanjang atau tidak.
- Tabel mentah (pembayaran, laporan) dibangkitkan lebih dulu; fitur keputusan dihitung darinya.
- Satu baris `dataset_prediksi_perpanjangan` = satu keputusan kontrak, dihitung pada `tanggal_evaluasi` (14-60 hari sebelum kontrak berakhir) memakai data **sebelum** tanggal itu saja, agar label tidak bocor ke fitur.
- Asumsi perilaku: penghuni yang sering telat bayar atau banyak laporan lebih mungkin tidak memperpanjang. Ini **aturan yang ditanam**, bukan temuan.
- Struktur tabel `db_seed/` mengikuti skema SQL Full-Stack (nama kolom, enum, kolom opsional). Kamar: 18 terisi, 1 kosong, 1 perbaikan per 27 November 2026.

### 5.3 Isi paket dan jumlah baris
| Tabel | `data_raw` | `data_clean` / `data_wrangled` |
| :-- | ---: | ---: |
| `hunian` | 141 | 139 |
| `tagihan` | 1.330 | 1.317 |
| `pembayaran` | 1.333 | 1.320 |
| `laporan` | 482 | 477 |
| `pekerjaan` | 473 | 468 |
| `pengeluaran` | 359 | 355 |
| `dataset_prediksi_perpanjangan` | 209 | 205 |
| `kamar` | 20 | 20 |

**`db_seed/`** (untuk Full-Stack): `akun` 141 (1 pemilik, 1 penjaga, 139 penghuni), `penghuni` 139, `kamar` 20, `hunian` 139, `kontrak_usulan` 139, `tagihan` 1.317, `pembayaran` 1.320, `laporan` 477, `pekerjaan` 468, `pengeluaran` 355, `faq` 20, dan `seed.sql`.

**`data_ai/`** (untuk AI Engineer): `dataset_prediksi_perpanjangan.csv` (205 baris, 130 penghuni), `hunian_aktif_fitur.csv` (19 penghuni dengan kontrak berjalan, tanpa label), `laporan_dummy_gabungan.csv` (300 baris, 5 kategori x 60), `intent_dummy_gabungan.csv` (250 baris, 5 intent x 50), dan `laporan_ambigu_uji.csv` (12 teks ambigu untuk menguji penandaan "perlu ditinjau", bukan data latih).

Deskripsi tiap kolom ada di `docs/data_dictionary.xlsx` (sheet Ringkasan File, Kamus Kolom, Catatan).

## 6. Aturan bisnis yang dipakai
- **Komposisi kamar (20):** NonAC 16, NonAC Berdua 3, AC Berdua 1.
- **Harga lama** (semua penghuni saat ini, dibayar bulanan): AC Berdua Rp1.000.000; NonAC Rp700.000; NonAC Berdua Rp900.000.
- **Harga baru** hanya untuk penghuni baru sejak **1 Januari 2027** (AC Rp1.300.000 per 2 bulan, AC Berdua Rp1.500.000, NonAC Rp800.000, NonAC Berdua Rp1.100.000), disertai skema bayar di muka. Pada data: `skema_harga` = lama, `periode_bayar_bulan` = 1, `tambah_ac` = 0 (konstan, bukan fitur).
- **Jatuh tempo** = tanggal masuk dikurangi 1 hari; pembayaran hanya transfer.
- **Perpanjangan** = keputusan tiap 6 bulan (asumsi tim, definisi dari pemilik belum dikonfirmasi).
- **Akun:** username = email penghuni, kata sandi awal dibuat pemilik, penghuni yang keluar kos dinonaktifkan.

## 7. Wrangling (`02_wrangling.ipynb`)
Bahan: `data_raw/` (kotoran disuntikkan oleh skrip, bukan kotoran asli UMKM). Semua kolom dibaca sebagai teks agar tidak ada konversi diam-diam, setiap langkah dicatat di `data_wrangled/ringkasan_wrangling.csv`, dan data mentah tidak diubah.

**Gathering.** Delapan tabel dimuat dari `data_raw/`.

**Assessing.** Profiling menemukan: 46 baris duplikat penuh (hunian 2, tagihan 13, pembayaran 13, laporan 5, pekerjaan 5, pengeluaran 4, dataset prediksi 4); sel kosong pada kolom wajib (`pembayaran.jumlah`, `laporan.kategori`, `pengeluaran.jumlah`, `rata_hari_telat`, `rata_hari_penyelesaian`); tiga format tanggal (`YYYY-MM-DD`, `DD/MM/YYYY`, `YYYY-MM-DD 00:00:00`) dan periode tagihan `MM/YYYY`; penulisan kategori tidak seragam (huruf besar/kecil, spasi tepi); dua pekerjaan dengan tanggal mulai dan selesai tertukar; tiga pengeluaran bernilai ekstrem (x10). Sel kosong yang memang sah menurut skema (mis. `tanggal_keluar` hunian aktif) tidak diperlakukan sebagai kotoran.

**Cleaning.**
| Masalah | Penanganan | Jumlah |
| :-- | :-- | ---: |
| Baris duplikat | hapus duplikat penuh, kunci utama harus unik | 46 baris |
| Format tanggal dan periode | seragamkan ke `YYYY-MM-DD` dan `YYYY-MM` | ratusan sel per kolom, rinci di log |
| Penulisan kategori | kunci huruf kecil tanpa spasi tepi, bentuk baku = yang paling sering | 19 + 14 + 40 + 14 + 8 + 6 sel |
| Tanggal tertukar (pekerjaan) | tukar mulai dan selesai | 2 baris |
| Nilai ekstrem pengeluaran | di atas 3x median kategori dibagi 10 | 3 baris |
| `pembayaran.jumlah` kosong | ambil dari `tagihan.jumlah` (pasti) | 40 sel |
| `laporan.kategori` kosong | ambil dari judul yang sama (pasti) | 14 sel |
| `pengeluaran.jumlah` kosong | median per kategori (perkiraan) | 12 sel |
| `rata_hari_telat`, `rata_hari_penyelesaian` kosong | 0 jika tidak ada kejadian, selain itu median (perkiraan) | 6 + 6 sel |

Setelah itu kolom dikonversi ke tipe yang sesuai (tanggal, bilangan bulat, desimal) dan hasilnya disimpan di `data_wrangled/`. Hasil: 141 -> 139, 1.330 -> 1.317, 1.333 -> 1.320, 482 -> 477, 473 -> 468, 359 -> 355, 209 -> 205 baris (hunian, tagihan, pembayaran, laporan, pekerjaan, pengeluaran, dataset prediksi).

## 8. EDA, temuan, dan rekomendasi (`03_eda.ipynb`)
Pemasukan dihitung dari pembayaran berstatus `diterima`; pembayaran `ditolak` dan `menunggu_verifikasi` tidak dihitung. Enam temuan disusun otomatis dari angka yang dihitung di notebook dan disimpan di `docs/temuan.csv`. Grafik ada di `figur/` (01-05).

| No | Temuan | Rekomendasi untuk dasbor |
| :-- | :-- | :-- |
| 1 | Saldo bersih positif di 71 dari 71 bulan. Rata-rata pemasukan Rp13,5 juta dan pengeluaran Rp4,5 juta per bulan (saldo sekitar Rp9,1 juta). Pengeluaran terbesar: gaji staff (34%), lalu listrik dan air (23%). | Kartu pemasukan, pengeluaran, saldo bulan berjalan; grafik tren bulanan; komposisi pengeluaran per kategori. |
| 2 | Per tanggal acuan ada 26 tagihan belum lunas senilai Rp19,4 juta (belum bayar 22, terlambat 3, sebagian 1), pada periode 2026-11 (8) dan 2026-12 (18). | Tabel tagihan belum lunas (urut jatuh tempo, filter status) untuk tindak lanjut dan pengingat. |
| 3 | Laporan terbanyak: kebersihan (115, 24%). Penyelesaian rata-rata 2,3 hari (tinggi), 5,0 hari (sedang), 9,5 hari (rendah). | Jumlah laporan per kategori, rata-rata hari penyelesaian per prioritas, daftar laporan menunggu/diproses beserta umurnya. |
| 4 | Pembayaran telat: AC Berdua 11%, NonAC 21%, NonAC Berdua 22%. AC Berdua hanya 1 kamar, jadi tidak cukup untuk disimpulkan. | Filter tipe kamar dengan jumlah sampel di label; jangan menyimpulkan dari tipe berkamar sedikit. |
| 5 | 41% keputusan memperpanjang. Tanpa telat bayar: 58% memperpanjang; telat >=3 kali: 22%. Tanpa laporan: 70%; >=3 laporan: 29%. Penyelesaian laporan cepat: 67%, lambat: 13%. | Daftar penghuni aktif berisiko dengan skor model dan penyebab utama per penghuni. |
| 6 | Lama penyelesaian laporan berkorelasi terkuat dengan perpanjangan (Spearman -0,46); harga sewa hampir tidak berkorelasi (0,04). | Sorot laporan yang melewati rata-rata penyelesaian prioritasnya sebagai pencegahan. |

Temuan 5 dan 6 mencerminkan aturan yang ditanam generator, bukan perilaku penghuni nyata (tercatat di kolom `catatan` pada `temuan.csv`). `durasi_hunian_bulan` dan `jumlah_perpanjangan_sebelumnya` berkorelasi 0,90, sehingga diperhatikan saat pemodelan.

## 9. Validasi data dan hasil analisis
**Validasi struktur** (`data_wrangled/hasil_validasi.csv`, 31 aturan): **29 lulus, 2 peringatan, 0 gagal.** Aturan yang diuji: kunci utama unik; relasi antartabel (hunian-kamar, tagihan-hunian, pembayaran-tagihan, pekerjaan-laporan, dataset prediksi-hunian); tanggal masuk < keluar dan tanggal keluar kosong hanya untuk hunian aktif; tanggal mulai <= selesai; tagihan tidak sebelum bulan masuk atau sesudah bulan keluar; nilai enum sesuai skema; jumlah tidak negatif.

Dua peringatan dicatat, bukan dikoreksi: (1) satu pembayaran sebagian (Rp350.000 dari tagihan Rp700.000, tagihan berstatus `sebagian`); (2) dua pengeluaran perbaikan bernilai 0 (Maret dan Mei 2023).

**Validasi terhadap kunci jawaban** (`data_clean/`): enam dari delapan tabel pulih **identik 100%** (hunian, tagihan, pembayaran, laporan, pekerjaan, kamar). Selisih hanya pada kolom hasil imputasi median: `pengeluaran.jumlah` 5 sel (galat rata-rata Rp111.483, maksimum Rp150.967), `rata_hari_telat` 4 baris (galat rata-rata 1,0 hari, maksimum 1,5), `rata_hari_penyelesaian` 4 baris (galat rata-rata 1,85 hari, maksimum 4,2). Pada data asli kunci jawaban tidak ada, jadi nilai imputasi harus dilaporkan sebagai perkiraan.

**Uji manual di Excel:** angka hasil analisis dicocokkan dengan hitungan manual di Excel; tangkapan layar buktinya ada di folder berikut: https://drive.google.com/drive/folders/15oOCj1EVSVseBrddUJ8S6ziZZAc3Tl5m?usp=drive_link

**Validasi hasil analisis:** angka pada temuan dihitung langsung dari tabel `data_wrangled/` oleh kode yang sama dengan yang menulis `temuan.csv`, sehingga teks mengikuti data bila diperbarui. Pembagian per penghuni, pemeriksaan kebocoran, dan interval kepercayaan model ada di bagian 10.

## 10. Model prediksi perpanjangan sewa (`04_model.ipynb`)
- **Target:** `berisiko` = 1 jika `label_perpanjangan` = `tidak` (59% data). Satu baris = satu keputusan kontrak (205 baris, 130 penghuni).
- **Fitur dipakai:** `telat_bayar`, `rata_hari_telat`, `jumlah_laporan`, `rata_hari_penyelesaian`, `jumlah_perpanjangan_sebelumnya` (semua dihitung sebelum `tanggal_evaluasi`).
- **Fitur dibuang:** `sisa_hari_kontrak` (acak 14-60 hari, tidak berkaitan dengan label), `harga_sewa` (hampir tidak berkorelasi; harga baru baru berlaku Januari 2027), `skema_harga`, `periode_bayar_bulan`, `tambah_ac` (konstan), pengenal dan tanggal. `durasi_hunian_bulan` dan `tipe_kamar` dibuang lewat ablasi.
- **Split:** 20% **penghuni** (bukan baris) sebagai data uji: latih 163 baris (104 penghuni), uji 42 baris (26 penghuni), tanpa penghuni di kedua sisi. Evaluasi memakai `StratifiedGroupKFold` 5 lipatan diulang 5 kali.
- **Baseline:** (a) tandai semua berisiko; (b) aturan sederhana "telat bayar >= 2 atau laporan >= 2". Karena kelas berisiko mayoritas, F1 saja menyesatkan.

**Perbandingan model (validasi silang per penghuni, fitur terpilih):**
| Model | F1 | Presisi | Recall | Akurasi seimbang | AUC |
| :-- | ---: | ---: | ---: | ---: | ---: |
| Baseline: semua berisiko | 0,74 | 0,58 | 1,00 | 0,50 | 0,50 |
| Baseline: aturan sederhana | 0,79 | 0,71 | 0,90 | 0,69 | - |
| **Regresi logistik (terpilih)** | 0,78 | **0,82** | 0,75 | **0,76** | **0,81** |
| Random forest | 0,79 | 0,78 | 0,81 | 0,74 | 0,79 |
| Gradient boosting | 0,77 | 0,75 | 0,82 | 0,70 | 0,78 |

Regresi logistik dipilih karena AUC tidak lebih rendah dari 0,01 dari yang terbaik dan paling mudah dijelaskan (setiap faktor punya arah dan bobot). **Catatan jujur:** F1 model tidak melampaui aturan sederhana; keunggulannya ada pada presisi (lebih sedikit salah tandai), akurasi seimbang, dan skor 0-1 yang bisa diurutkan dan dijelaskan. Aturan sederhana dirancang setelah melihat EDA, jadi perbandingan sedikit menguntungkannya.

**Hasil lain:**
- **Estimasi out-of-fold:** F1 0,771 (selang 95% 0,704-0,833), AUC 0,809 (0,733-0,880).
- **Data uji (dipakai sekali):** F1 0,86, presisi 0,85, recall 0,88, AUC 0,94, akurasi seimbang 0,82. Hanya 42 baris, jadi berisik; pegangan utama adalah validasi silang.
- **Pemeriksaan kebocoran:** pembagian acak per baris vs per penghuni selisih F1 maksimum 0,009 dan AUC 0,009, tidak ada indikasi kebocoran.
- **Ablasi fitur:** tanpa `durasi_hunian_bulan` dan `tipe_kamar` (5 fitur) AUC 0,815, setara atau lebih baik daripada 7 fitur (0,799).
- **Tingkat risiko untuk dasbor:** rendah < 0,40, sedang 0,40 sampai < 0,65, tinggi >= 0,65. Laju tidak memperpanjang aktual naik monoton: rendah 26%, sedang 62%, tinggi 86%.
- **Kasus tepi:** perilaku sangat baik (skor 0,01), banyak telat dan laporan lambat (0,99), kolom kosong (0,61, tanpa error), tipe kamar tak dikenal (diabaikan encoder, tanpa error).
- **Skor penghuni aktif** (19 penghuni): rendah 11, sedang 2, tinggi 6. Penghuni dengan sisa kontrak > 60 hari ditandai **pantau**, bukan **siap dievaluasi** (6 siap dievaluasi, 13 pantau), karena model dilatih pada kontrak yang mendekati akhir. Setiap skor disertai faktor pendorong utama.

Keluaran di `model/`: `model_perpanjangan.joblib`, `model_info.json`, `metrik_model.csv`, `skor_risiko_penghuni_aktif.csv`.

## 11. Dasbor (`dashboard/app.py`, Streamlit)
- **Halaman:** Ringkasan, Keuangan, Operasional, Penghuni berisiko, Unggah CSV.
- **Fitur:** filter rentang tanggal dan tipe kamar; tujuh indikator utama; enam temuan beserta rekomendasi; skor risiko penghuni aktif beserta faktor pendorong; **pembaruan data lewat unggah CSV** (menilai skor risiko dari berkas yang diunggah, kolom mengikuti `urutan_kolom_input` di `model/model_info.json`).
- **Menjalankan:** `streamlit run dashboard/app.py` (setelah ketiga notebook dijalankan).
- **Integrasi ke aplikasi web:** dasbor di-deploy terpisah dan diakses dari halaman pemilik aplikasi tim Full-Stack: https://kos-putri-alhamra.vercel.app/pemilik. Skor dan kategori risiko perpanjangan sewa dari model tampil di https://kos-putri-alhamra.vercel.app/pemilik/prediksi-churn. Data halaman analisis disediakan lewat `serah_terima_fs/analisis_temuan.json`.
- **Tautan dasbor ter-deploy:** https://kos-putri-alhamra.streamlit.app/
- **Akses:** pembatasan hanya untuk pemilik dilakukan lewat login peran di aplikasi web (dasbor sendiri belum memakai login).

## 12. Panduan pemakaian data

**Full-Stack (FS)**
- Gunakan `db_seed/seed.sql` pada database **kosong** (ID identity `GENERATED ALWAYS`, sudah memakai `OVERRIDING SYSTEM VALUE` dan reset sequence), atau CSV di `db_seed/` setelah memastikan `hunian.csv`, `penghuni.csv`, `laporan.csv`, dan `pekerjaan.csv` adalah versi v2.1 (139/139/477/468 baris). Versi lama tidak cocok dengan `tagihan.csv`.
- Nama kolom dan enum mengikuti skema SQL FS; `urgensi` pada data AE menjadi `prioritas` di database.
- `kontrak_usulan.csv` adalah usulan tabel baru (harga, periode bayar, tanggal berakhir). Skema FS belum punya `tanggal_kontrak_berakhir` dan `jumlah_perpanjangan`, padahal skor prediksi membutuhkannya.
- Tabel yang sengaja tidak diseed: `foto`, `notifikasi`, `pengaturan_pengingat`, `pengingat_log`, `riwayat_chat`, `riwayat_klasifikasi`, `prediksi_perpanjangan` (diisi aplikasi atau model).
- Seluruh data dummy; kata sandi hanya placeholder dan harus di-hash oleh backend saat seeding.

**AI Engineer (AE)**
- **Model prediksi:** `model/model_perpanjangan.joblib` dan `model/model_info.json` (urutan kolom input, penanganan kolom kosong, batas tingkat risiko). Muat dengan **scikit-learn 1.9.1** atau latih ulang dari `04_model.ipynb`. Skor 19 penghuni aktif untuk demo: `model/skor_risiko_penghuni_aktif.csv`.
- **Split:** wajib **per `penghuni_id`** (GroupKFold); laporkan F1 untuk kelas "tidak memperpanjang". ID pada `dataset_prediksi_perpanjangan.csv` (`P001`, `K01`) berbeda dari tabel database (angka); padankan lewat `hunian_id`.
- **Klasifikasi laporan dan intent:** gunakan `laporan_dummy_gabungan.csv` dan `intent_dummy_gabungan.csv`. Pisahkan data uji tulis tangan sebelum augmentasi, dan jangan memakai 40 pertanyaan uji chatbot sebagai data latih. Teks ambigu ada di `laporan_ambigu_uji.csv` untuk menguji penandaan "perlu ditinjau" lewat ambang keyakinan.
- **Aturan pelabelan intent:** komplain tentang kondisi atau kerusakan = `laporan`; permintaan bicara langsung ke pemilik = `hubungi_pemilik`.
- `laporan_operasional` tidak berisi teks; teks ada di `laporan_dummy_gabungan.csv`.

## 13. Catatan hasil uji
| Yang diuji | Hasil |
| :-- | :-- |
| Wrangling: aturan validasi (31 aturan) | 29 lulus, 2 peringatan, 0 gagal |
| Wrangling vs kunci jawaban | 6 dari 8 tabel identik 100%; selisih hanya pada sel imputasi median |
| Hasil analisis vs hitungan manual di Excel | tangkapan layar bukti: [folder Google Drive](https://drive.google.com/drive/folders/15oOCj1EVSVseBrddUJ8S6ziZZAc3Tl5m?usp=drive_link) |
| Dasbor ter-deploy | https://kos-putri-alhamra.streamlit.app/ |
| Model: kebocoran data (acak vs per penghuni) | selisih maksimum 0,009, tidak ada indikasi kebocoran |
| Model: kasus tepi (kolom kosong, kategori baru) | skor wajar, tanpa error |
| Model: muat ulang `joblib` | prediksi identik dengan model di memori |
| `seed.sql` vs CSV | FK konsisten, enum valid, nomor kamar unik, satu kamar satu penghuni aktif, jumlah baris sama; diuji di SQLite, sudah di PostgreSQL |
| Skrip dari struktur repo | `buat_seed_db.py` menghasilkan berkas identik dengan `db_seed/` |

## 14. Perubahan dari rencana dan kendala
- **Data asli terbatas:** UMKM hanya memberi jumlah kamar, tipe, harga, dan penjaga. Rencana menambah sekitar 10 baris data asli dibatalkan karena tidak ada sumbernya; seluruh data transaksi dummy berlabel.
- **Harga dan tagihan berubah:** harga baru berlaku untuk penghuni baru sejak 1 Januari 2027, jadi data memakai harga lama dan tagihan bulanan; skema bayar di muka dan potongan belum dipakai.
- **Struktur data mengikuti skema FS:** `hunian_dummy` diganti nama menjadi `dataset_prediksi_perpanjangan`; `urgensi` menjadi `prioritas`; kategori `internet` dipetakan ke `lainnya` pada laporan; kategori pengeluaran diseragamkan (`listrik_air`, `gaji_staff`, `lain_lain`).
- **Paket data dua kali ditambal** (v2.1, v2.1.1, v2.1.2: harga lama, kategori pengeluaran, penjaga tunggal) tanpa membangkitkan ulang seluruh data; ringkasan ada di catatan perubahan.
- **Dua kos:** pemilik memiliki dua kos di jalan berbeda; proyek memakai satu kos. Jika dua kos wajib, ID kamar harus unik global dan tabel `kamar` perlu `kos_id`.
- **Tabel kontrak diusulkan** ke FS untuk harga per penghuni dan skema bayar.
- **Asumsi belum dikonfirmasi:** periode perpanjangan 6 bulan dan pola retensi; konfirmasi tertulis dari AE dan FS: sudah dikonfirmasi.

## 15. Keterbatasan
1. **Data dummy:** pola retensi ditanam generator, sehingga skor model bukan bukti perilaku penghuni nyata.
2. **Satu kos, sampel tipe kamar tidak seimbang** (AC Berdua hanya satu kamar); perbandingan per tipe tidak bisa disimpulkan.
3. **Data kecil** (205 baris, 130 penghuni); angka pada data uji berisik dan selang kepercayaan lebar.
4. **Fitur hitungan menumpuk** seiring lama tinggal (`telat_bayar`, `jumlah_laporan`); penghuni aktif dinilai saat kontrak masih berjalan, berbeda dari data latih. Skor ditandai "pantau" jika sisa kontrak > 60 hari. Versi berikutnya sebaiknya mencoba laju per bulan.
5. **Imputasi dan koreksi ekstrem** (median, 3x median) adalah perkiraan dan perlu dikonfirmasi pada data asli.
6. **Kotoran di `data_raw/` disuntikkan skrip**, lebih rapi dan lebih mudah dipulihkan daripada data nyata.
7. **Dasbor** membaca berkas CSV statis
8. **Dua pengeluaran perbaikan bernilai 0** dan satu pembayaran sebagian dicatat sebagai peringatan validasi, bukan dikoreksi.
9. **Belum dikonfirmasi pemilik:** nomor kamar asli, definisi "perpanjangan", harga lama AC sendiri, aturan potongan bayar di muka.
10. **Pengujian `seed.sql`** baru di SQLite.

## 16. Pemetaan checklist Main/Side Quest ke bukti
Status dan bukti per butir checklist capaian Data Science (7 Main Quest, 14 Side Quest). Path bukti relatif terhadap repositori GitHub `kos-Putri-Alhamra`.

| No | Quest | Kriteria | Status | Keterangan dan bukti |
| :-: | :-: | :-- | :-: | :-- |
| 1 | Main | Mengidentifikasi dan menganalisis bersama tim masalah UMKM yang akan diselesaikan dan menjelaskan peran data dalam solusi tersebut. | Terpenuhi | Masalah pengelolaan laporan kerusakan dan keuangan Kos Putri Alhamra serta peran data dijelaskan di README. Bukti: GitHub `kos-Putri-Alhamra`, `data-science/README.md` |
| 2 | Main | Merumuskan pertanyaan bisnis yang dapat dijawab melalui analisis data. | Terpenuhi | Empat pertanyaan bisnis (keuangan, operasional, keterlambatan bayar per tipe kamar, retensi penghuni) dirumuskan di README. Bukti: GitHub `kos-Putri-Alhamra`, `data-science/README.md` |
| 3 | Main | Melakukan seluruh tahapan pengolahan data (*data wrangling*). | Terpenuhi | Tahapan *gathering*, *assessing*, dan *cleaning*: 46 baris duplikat dihapus, format tanggal dan kategori diseragamkan, nilai kosong dan ekstrem ditangani, semuanya tercatat di log. Bukti: `data-science/notebooks/02_wrangling.ipynb`, `data-science/data_wrangled/` |
| 4 | Main | Mengolah dan menganalisis data untuk menjawab pertanyaan bisnis, disertai penjelasan proses dan hasilnya. | Terpenuhi | Data hasil wrangling dianalisis (EDA) untuk menjawab keempat pertanyaan bisnis, lengkap dengan tabel, grafik, dan penjelasan hasil. Bukti: `data-science/notebooks/03_eda.ipynb`, `data-science/figur/` |
| 5 | Main | Menyajikan temuan dan rekomendasi yang mudah dipahami serta relevan dengan solusi tim. | Terpenuhi | Enam temuan beserta rekomendasi tersimpan di `temuan.csv` dan ditampilkan di dasbor. Bukti: `data-science/docs/temuan.csv` dan `data-science/dashboard/` |
| 6 | Main | Menyediakan data atau hasil analisis dalam bentuk yang dapat digunakan oleh anggota tim lain, disertai penjelasan cara penggunaannya. | Terpenuhi | Data siap pakai per tim lengkap dengan README, kamus data, dan aturan pemakaian. Bukti: `data-science/README.md`, `data-science/docs/data_dictionary.xlsx`, `data-science/db_seed/`, `data-science/data_ai/` |
| 7 | Main | Memeriksa ketepatan data dan hasil analisis sebelum digunakan dalam solusi akhir. | Terpenuhi | Validasi data dengan 31 aturan (29 lulus, 2 peringatan dicatat), hasil wrangling dicocokkan dengan kunci jawaban, dan hasil analisis diuji dengan hitungan manual di Excel. Bukti: `data-science/data_wrangled/hasil_validasi.csv`, `data-science/notebooks/02_wrangling.ipynb`, tangkapan layar uji manual Excel di Drive: https://drive.google.com/drive/folders/15oOCj1EVSVseBrddUJ8S6ziZZAc3Tl5m?usp=drive_link |
| 8 | Side | Mengembangkan dasbor interaktif menggunakan Streamlit atau teknologi visualisasi lain yang sesuai. | Terpenuhi | Dasbor interaktif Streamlit untuk pemilik kos, sudah di-deploy. Bukti: `data-science/dashboard/`, https://kos-putri-alhamra.streamlit.app/ |
| 9 | Side | Menampilkan indikator bisnis dan menyediakan filter yang relevan untuk membantu pengguna memahami kondisi bisnis. | Terpenuhi | Dasbor menampilkan tujuh indikator bisnis dengan filter rentang tanggal dan tipe kamar. Bukti: `data-science/dashboard/`, https://kos-putri-alhamra.streamlit.app/ |
| 10 | Side | Menyediakan pembaruan data melalui unggahan file atau koneksi ke sumber data. | Terpenuhi | Dasbor menyediakan fitur mengunggah data CSV. Bukti: `data-science/dashboard/`, https://kos-putri-alhamra.streamlit.app/ |
| 11 | Side | Memprioritaskan penggunaan data primer yang diperoleh langsung dari UMKM. Jika data primer tidak tersedia atau belum mencukupi, boleh menggunakan data dummy atau data publik yang sesuai dengan karakteristik data asli. | Terpenuhi | Data primer dari UMKM terbatas pada jumlah kamar, tipe, harga, dan penjaga, selebihnya dummy berlabel dengan cara pembuatan dan keterbatasan dijelaskan. Bukti: `data-science/README.md` dan `data-science/docs/data_dictionary.xlsx` |
| 12 | Side | Mengintegrasikan dasbor ke aplikasi web bersama tim Full-stack. | Terpenuhi | Dasbor analitik Streamlit di-deploy secara terpisah dan diintegrasikan dengan aplikasi web tim Full-stack melalui tautan/akses langsung dari halaman pemilik. Bukti: https://kos-putri-alhamra.vercel.app/pemilik (dasbor: https://kos-putri-alhamra.streamlit.app/) |
| 13 | Side | Menyepakati kebutuhan dan format data bersama tim Gen AI. Jika data primer tidak mencukupi, boleh menggunakan data dummy atau data publik. Penggunaan data dummy atau data publik harus diberi label yang jelas, disertai penjelasan sumber atau cara pembuatannya serta keterbatasan penggunaannya. | Terpenuhi | Kebutuhan dan format data (kolom, label, aturan split, aturan pelabelan intent) didokumentasikan di folder `data_ai` dan README; data dummy diberi label (kolom `sumber`) beserta cara pembuatan dan keterbatasannya. Bukti: `data-science/README.md`, `data-science/data_ai/` |
| 14 | Side | Melakukan pelabelan, transformasi, atau *feature engineering* sesuai kebutuhan model. | Terpenuhi | Pelabelan data (kategori, prioritas, intent, label perpanjangan) dan fitur turunan untuk model disiapkan. Bukti: `data-science/data_ai/` dan `data-science/notebooks/04_model.ipynb` |
| 15 | Side | Menyusun kamus data (*data dictionary*) atau penjelasan isi dataset agar mudah digunakan. | Terpenuhi | Kamus data seluruh tabel tersedia dalam satu berkas (ringkasan file, kamus kolom, catatan). Bukti: `data-science/docs/data_dictionary.xlsx` |
| 16 | Side | Menyiapkan pembagian data yang sesuai untuk *training* dan *testing* model serta mencegah kebocoran data. | Terpenuhi | Data dibagi per penghuni (latih 163 baris, uji 42 baris, tanpa penghuni di kedua sisi) dengan StratifiedGroupKFold; fitur dihitung sebelum tanggal evaluasi; pemeriksaan kebocoran (acak vs per penghuni) selisih maksimum 0,009. Bukti: `data-science/notebooks/04_model.ipynb` |
| 17 | Side | Mengembangkan model *classification*, *regression*, *forecasting*, dan model lain yang sesuai kebutuhan fitur. | Terpenuhi | Model *classification* prediksi perpanjangan sewa (regresi logistik terpilih, dibandingkan dengan random forest dan gradient boosting); keluarannya skor risiko 0-1 dengan tingkat rendah/sedang/tinggi. Bukti: `data-science/notebooks/04_model.ipynb`, `data-science/model/` |
| 18 | Side | Melakukan *feature engineering* dan mengevaluasi pengaruhnya terhadap kinerja model. | Terpenuhi | Fitur turunan dihitung sebelum tanggal evaluasi; pengaruh fitur dievaluasi lewat ablasi (7 fitur: AUC 0,799; 5 fitur terpilih: AUC 0,815). Bukti: `data-science/notebooks/04_model.ipynb` (bagian Pemilihan fitur) |
| 19 | Side | Menguji model pada data yang tidak digunakan untuk *training* dengan pembagian data dan metrik evaluasi yang sesuai. | Terpenuhi | Model diuji sekali pada data uji terpisah (42 baris, 26 penghuni): F1 kelas tidak memperpanjang 0,86, presisi 0,85, recall 0,88, AUC 0,94; validasi silang per penghuni F1 0,78, AUC 0,81, selang kepercayaan 95% dilaporkan. Bukti: `data-science/notebooks/04_model.ipynb` |
| 20 | Side | Membandingkan hasil model dan menjelaskan keterbatasannya jika menguji lebih dari satu model. | Terpenuhi | Tiga model dibandingkan dengan dua baseline pada F1, presisi, recall, akurasi seimbang, dan AUC; F1 model tidak melampaui aturan sederhana, keunggulan pada presisi dan skor bertingkat; keterbatasan (data dummy, data kecil, pergeseran data) dijelaskan. Bukti: `data-science/notebooks/04_model.ipynb`, `data-science/model/metrik_model.csv`, `data-science/README.md` |
| 21 | Side | Mengintegrasikan hasil prediksi ke aplikasi web bersama tim Full-stack. | Terpenuhi | Hasil skor dan kategori risiko prediksi perpanjangan sewa dari model Data Science telah terintegrasi dan tampil di aplikasi web milik tim Full-stack pada halaman pemilik. Bukti: Halaman web `https://kos-putri-alhamra.vercel.app/pemilik/prediksi-churn` |

## 17. Sumber dan pustaka
- Informasi kos (jumlah kamar, tipe, harga, aturan, bahan FAQ): Pak Yusuf (pemilik), melalui tim.
- Skema database: SQL dari tim Full-Stack.
- Pustaka: pandas, NumPy, scikit-learn 1.9.1, matplotlib, joblib, Streamlit, JupyterLab (versi lengkap di `requirements.txt`).
- Dataset dibangkitkan dengan `generate_dummy_data.py` dan `buat_seed_db.py` (seed 42); teks laporan dan intent tambahan ditulis dengan ditandai `dummy_tambahan`.