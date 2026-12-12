# Data Science - Kos Putri Alhamra (Tim A26-CS136)

**Penanggung jawab:** Muhammad Rifqi Fathurrahman (DS308B6Y1251)
**Versi paket data:** v2.1.1 | **Status:** Minggu 2-3 (wrangling, EDA, model v1, dan dasbor v1 selesai; dasbor belum di-deploy)

> **Penting:** semua data di folder ini adalah **data dummy berlabel**. Hanya informasi kos (jumlah kamar, tipe, harga, aturan, bahan FAQ) yang bersumber dari pemilik, Pak Yusuf. Pola, temuan, dan skor model berasal dari aturan yang ditanam saat data dibuat, jadi dibaca sebagai **contoh alur analisis** yang akan divalidasi dengan data asli.

## 1. Peran data dalam solusi
1. **Keuangan:** ringkasan pemasukan, pengeluaran, dan saldo bersih per bulan untuk pemilik.
2. **Operasional:** pola laporan kerusakan dan lama penyelesaiannya per prioritas.
3. **Retensi:** skor risiko penghuni tidak memperpanjang sewa, sebagai peringatan dini sebelum kontrak berakhir.

## 2. Struktur folder
```
data-science/
├── README.md
├── requirements.txt
├── .gitignore
├── 02_wrangling.ipynb          # data_raw -> data_wrangled (+ validasi + cocokkan dengan kunci jawaban)
├── 03_eda.ipynb                # data_wrangled -> temuan.csv + figur/
├── 04_model.ipynb              # dataset prediksi -> model/ + skor penghuni aktif
├── buat_data_raw.py            # membuat data_raw (dikotori) dari tabel bersih, seed 42
├── kerangka_dictionary.py      # membuat/menyegarkan data_dictionary.xlsx
├── data_dictionary.xlsx        # kamus kolom
├── temuan.csv                  # temuan + rekomendasi untuk dasbor
├── dashboard/                  # dasbor Streamlit v1 (app.py)
├── db_seed/                    # paket data untuk Full-Stack (CSV per tabel + seed.sql)
├── data_ai/                    # data model dan AE: dataset_prediksi_perpanjangan, hunian_aktif_fitur, laporan_dummy_gabungan, intent_dummy_gabungan
├── data_raw/                   # bahan latihan wrangling (sengaja kotor)
├── data_clean/                 # kunci jawaban: tabel bersih (hanya untuk evaluasi wrangling)
├── data_wrangled/              # hasil wrangling (bertipe data benar) + log + hasil validasi
├── kunci/                      # daftar kotoran yang disuntikkan (untuk evaluasi)
├── model/                      # model_perpanjangan.joblib, model_info.json, metrik, skor penghuni aktif
└── figur/                      # gambar EDA dan model (PNG)
```

## 3. Cara menjalankan
Python 3.12 (diuji dengan versi di `requirements.txt`).
```bash
pip install -r requirements.txt
jupyter lab                      # jalankan dari folder data-science/ agar path relatif benar
```
Jalankan notebook **berurutan**: `02_wrangling.ipynb` -> `03_eda.ipynb` -> `04_model.ipynb` (Run All). Dasbor dijalankan setelah ketiga notebook (membaca `data_wrangled/`, `temuan.csv`, dan `model/`):
```bash
streamlit run dashboard/app.py
```
Folder `data_raw/`, `data_clean/`, dan `kunci/` sudah disertakan; untuk membuatnya ulang dari `db_seed/` dan `data_ai/` (hasilnya identik karena seed tetap):
```bash
python buat_data_raw.py
python kerangka_dictionary.py    # opsional: segarkan kamus kolom
```

## 4. Alur data
```
db_seed/ + data_ai/ --buat_data_raw.py--> data_raw/ (kotor)  +  data_clean/ (kunci jawaban)  +  kunci/
data_raw/ --02_wrangling--> data_wrangled/ --03_eda--> temuan.csv, figur/
data_wrangled/ + data_ai/ --04_model--> model/ (model, info, metrik, skor penghuni aktif)
```

## 5. Isi data
**`data_raw/` (kotor) dan `data_clean/` (bersih)** - jumlah baris:

| Tabel | data_raw | data_clean |
| :--- | ---: | ---: |
| `hunian` | 141 | 139 |
| `tagihan` | 1.330 | 1.317 |
| `pembayaran` | 1.333 | 1.320 |
| `laporan` | 482 | 477 |
| `pekerjaan` | 473 | 468 |
| `pengeluaran` | 359 | 355 |
| `dataset_prediksi_perpanjangan` | 209 | 205 |
| `kamar` | 20 | 20 |

Kotoran yang disuntikkan pada `data_raw/`: baris duplikat, nilai kosong, format tanggal campur (`YYYY-MM-DD`, `DD/MM/YYYY`, `YYYY-MM-DD 00:00:00`), periode tagihan `MM/YYYY`, penulisan kategori tidak seragam, nilai ekstrem (x10), dan tanggal mulai/selesai tertukar. Rinciannya ada di `kunci/ringkasan_kotoran.csv`.

**`db_seed/`** adalah paket untuk Full-Stack, nama kolom sesuai skema database mereka: `akun` 142, `penghuni` 139, `kamar` 20, `hunian` 139, `kontrak_usulan` 139, `tagihan` 1.317, `pembayaran` 1.320, `laporan` 477, `pekerjaan` 468, `pengeluaran` 355, `faq` 20, serta `seed.sql`.

**`data_ai/`:** `dataset_prediksi_perpanjangan.csv` (205 baris, 130 penghuni; satu baris = satu keputusan kontrak) dan `hunian_aktif_fitur.csv` (19 penghuni dengan kontrak berjalan, tanpa label). Untuk AE: `laporan_dummy_gabungan.csv` (300 baris; teks, kategori, urgensi) dan `intent_dummy_gabungan.csv` (250 baris; teks, intent).

Deskripsi tiap kolom ada di `data_dictionary.xlsx`.

## 6. Aturan bisnis yang dipakai
- **Harga lama** (semua penghuni saat ini, bayar bulanan): AC Berdua Rp1.000.000; NonAC Rp700.000; NonAC Berdua Rp900.000. Harga lama AC sendiri belum diketahui, jadi belum ada di data.
- **Harga baru** hanya untuk penghuni baru sejak **1 Januari 2027**; skema bayar di muka dan potongan baru berlaku setelah itu (pada data: `skema_harga` = lama, `periode_bayar_bulan` = 1, `tambah_ac` = 0, konstan).
- Kontrak 6 bulan (asumsi tim); jatuh tempo = tanggal masuk dikurangi 1 hari; pembayaran hanya transfer.

## 7. Hasil
- **Wrangling:** semua kotoran tertangani; hasil dicocokkan dengan kunci jawaban (tabel yang bisa dipulihkan persis identik 100%; selisih hanya pada kolom hasil imputasi median). Hasil validasi di `data_wrangled/hasil_validasi.csv`.
- **EDA:** enam temuan dengan rekomendasi untuk dasbor di `temuan.csv`; grafik di `figur/`.
- **Model v1:** `logreg` dengan fitur telat_bayar, rata_hari_telat, jumlah_laporan, rata_hari_penyelesaian, jumlah_perpanjangan_sebelumnya. Validasi silang per penghuni: F1 0.78, presisi 0.82, recall 0.75, AUC 0.81. Catatan: F1 model tidak melampaui aturan sederhana (telat bayar >= 2 atau laporan >= 2); keunggulan model ada pada presisi, akurasi seimbang, dan skor 0-1 yang bisa dijelaskan. Rincian di `04_model.ipynb`.
- **Dasbor v1** (`dashboard/app.py`): lima halaman (Ringkasan, Keuangan, Operasional, Penghuni berisiko, Unggah CSV), filter rentang tanggal dan tipe kamar, tujuh indikator utama beserta enam temuan dan rekomendasi, serta penilaian skor risiko dari CSV unggahan.

## 8. Serah terima
**Full-Stack (FS)**
- Gunakan `db_seed/seed.sql` pada database **kosong**, atau CSV di `db_seed/` setelah memastikan `hunian.csv`, `penghuni.csv`, `laporan.csv`, dan `pekerjaan.csv` adalah versi v2.1 (139/139/477/468 baris). Versi lama dari paket sebelumnya tidak cocok dengan `tagihan.csv`.
- `kontrak_usulan.csv` adalah usulan tabel baru; skema FS belum punya `tanggal_kontrak_berakhir` dan `jumlah_perpanjangan`.
- Seluruh data dummy; kata sandi hanya placeholder.

**AI Engineer (AE)**
- Model dan spesifikasinya: `model/model_perpanjangan.joblib` dan `model/model_info.json` (urutan kolom input, penanganan kolom kosong, batas tingkat risiko). Muat dengan **scikit-learn 1.9.1** atau latih ulang dari `04_model.ipynb`.
- Skor 19 penghuni aktif untuk demo: `model/skor_risiko_penghuni_aktif.csv`.
- Pembagian latih/uji harus per penghuni (satu penghuni punya beberapa baris). Format ID pada `dataset_prediksi_perpanjangan.csv` (`P001`, `K01`) berbeda dari tabel database (angka); padankan lewat `hunian_id`.

## 9. Keterbatasan
1. Data dummy: pola retensi ditanam generator, sehingga skor model bukan bukti perilaku penghuni nyata.
2. Satu kos saja, dan sebagian tipe kamar hanya diwakili sedikit kamar (AC Berdua satu kamar); perbandingan per tipe tidak bisa disimpulkan.
3. Data kecil (205 baris, 130 penghuni); angka evaluasi pada data uji berisik.
4. Fitur hitungan (`telat_bayar`, `jumlah_laporan`) menumpuk seiring lama tinggal; penghuni aktif dinilai pada saat kontrak masih berjalan, berbeda dari data latih. Skor ditandai "pantau" jika sisa kontrak > 60 hari.
5. Aturan pengisian nilai kosong dan koreksi nilai ekstrem (3x median) perlu dikonfirmasi pada data asli.
6. Dasbor v1 membaca berkas CSV statis, belum terhubung ke database, belum memakai login, dan belum di-deploy; pembatasan akses pemilik masih keputusan terbuka.
7. Dua pengeluaran perbaikan bernilai 0 dan satu pembayaran sebagian dicatat sebagai peringatan validasi, bukan dikoreksi.
8. Komposisi kamar per tipe, nomor kamar, definisi "perpanjangan", dan harga lama AC sendiri belum dikonfirmasi pemilik.

## 10. Yang belum dikerjakan
Dasbor v2 dan deploy, integrasi dasbor dan skor risiko ke website bersama FS, pengujian (dasbor, prediksi, demo ke pemilik), dan audit akhir checklist Tech Stack.
