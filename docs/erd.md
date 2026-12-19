# ERD Database Kos Putri Alhamra
```mermaid
erDiagram
    akun ||--o| penghuni : "profil penghuni"
    penghuni ||--o{ hunian : "menempati"
    kamar ||--o{ hunian : "ditempati"
    hunian ||--o{ tagihan : "ditagih"
    tagihan ||--o{ pembayaran : "dibayar"
    tagihan ||--o{ pengingat_log : "diingatkan"
    hunian ||--o{ prediksi_perpanjangan : "diprediksi"
    tarif ||--o{ tarif_diskon : "potongan paket"

    akun ||--o{ laporan : "melapor"
    kamar ||--o{ laporan : "lokasi"
    laporan ||--o{ pekerjaan : "dikerjakan"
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

    akun {
        int akun_id PK
        varchar username "email login"
        varchar password "hash bcrypt"
        varchar nama
        varchar no_hp
        varchar role "pemilik, penjaga, penghuni, kebersihan"
        boolean is_active
        timestamp password_diganti_pada
    }
    penghuni {
        int penghuni_id PK
        int akun_id FK
        varchar asal_instansi
        text alamat_asal
        varchar kontak_darurat_nama
        varchar kontak_darurat_hp
    }
    kamar {
        int kamar_id PK
        varchar nomor_kamar
        varchar tipe
        numeric harga_bulanan
        varchar status
        boolean ac
        int lantai
    }
    hunian {
        int hunian_id PK
        int penghuni_id FK
        int kamar_id FK
        date tanggal_masuk
        date tanggal_keluar
        varchar status
        int durasi_bayar_bulan "1, 2, 3, 6"
    }
    tarif {
        int tarif_id PK
        boolean ac
        varchar tipe
        numeric harga_per_bulan
        date berlaku_mulai
    }
    tarif_diskon {
        int tarif_id FK
        int durasi_bulan
        numeric potongan_per_bulan
    }
    tagihan {
        int tagihan_id PK
        int hunian_id FK
        varchar periode
        numeric jumlah
        date jatuh_tempo
        varchar status
        int jumlah_bulan
    }
    pembayaran {
        int pembayaran_id PK
        int tagihan_id FK
        numeric jumlah
        text bukti_bayar "path di bucket bukti-bayar"
        varchar status
        int diverifikasi_oleh FK
        text alasan_penolakan
    }
    pengingat_log {
        int log_id PK
        int tagihan_id FK
        varchar kanal
        timestamp dikirim_pada
    }
    pengaturan_pengingat {
        int pengaturan_id PK
        int hari_sebelum_jatuh_tempo
        time jam_kirim
        boolean is_active
    }
    prediksi_perpanjangan {
        int prediksi_id PK
        int hunian_id FK
        numeric probabilitas
        varchar versi_model
    }
    laporan {
        int laporan_id PK
        int pelapor_id FK
        int kamar_id FK
        varchar judul
        text deskripsi
        varchar kategori "plumbing, listrik, furnitur, kebersihan, lainnya"
        varchar prioritas
        varchar status "menunggu, diproses, selesai, ditolak, dibatalkan"
        boolean perlu_ditinjau
        timestamp hasil_diterima_pada
        int hasil_diterima_oleh FK
    }
    pekerjaan {
        int pekerjaan_id PK
        int laporan_id FK
        int penjaga_id FK
        text catatan
        varchar status
        timestamp tanggal_mulai
        timestamp tanggal_selesai
    }
    foto {
        int foto_id PK
        int laporan_id FK
        int pekerjaan_id FK
        varchar url
        varchar jenis "kerusakan, proses, hasil_perbaikan"
    }
    riwayat_laporan {
        int riwayat_id PK
        int laporan_id FK
        varchar aksi
        int oleh_akun_id FK
        text catatan
    }
    riwayat_klasifikasi {
        int klasifikasi_id PK
        int laporan_id FK
        varchar kategori_prediksi
        varchar prioritas_prediksi
        numeric confidence
        varchar versi_model
    }
    kontrol_kebersihan {
        int kontrol_id PK
        date tanggal
        varchar area
        int petugas_id FK
        varchar foto "URL foto bukti"
        text catatan
    }
    pengeluaran {
        int pengeluaran_id PK
        int pekerjaan_id FK
        varchar kategori
        numeric jumlah
        date tanggal
        int dicatat_oleh FK
        timestamp dibatalkan_pada
    }
    notifikasi {
        int notifikasi_id PK
        int akun_id FK
        varchar judul
        text pesan
        boolean is_read
        varchar tautan
    }
    riwayat_chat {
        int chat_id PK
        varchar session_id
        varchar sender
        text pesan
        int akun_id FK
    }
    faq {
        int faq_id PK
        text pertanyaan
        text jawaban
        varchar kategori
        boolean is_active
    }
```

Catatan:

- Kolom yang ditampilkan adalah kolom utama; kolom `created_at` dan `updated_at` ada di hampir semua tabel dan tidak digambar.
- `pengaturan_pengingat` dan `faq` berdiri sendiri tanpa relasi.
- Penugasan penjaga tersimpan di tabel `pekerjaan`, bukan di `laporan`.
- Foto laporan dan kebersihan disimpan di Supabase Storage bucket `foto-laporan`; bukti transfer di bucket `bukti-bayar`. Database hanya menyimpan path atau URL-nya.
