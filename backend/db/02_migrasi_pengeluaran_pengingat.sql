-- ============================================================================
-- Migrasi Paket 2 (Pengeluaran, Notifikasi, Pengingat)
-- Jalankan SEKALI di Supabase SQL Editor SEBELUM memasang kode Paket 2.
-- Syarat: migrasi Paket 1 sudah dijalankan.
-- Tips: deselect teks dulu (klik area kosong) supaya seluruh script ikut berjalan.
-- Aman untuk data lama: hanya menambah kolom (boleh kosong) dan satu indeks.
-- ============================================================================

-- 1) Pembatalan pengeluaran (bukan hapus): siapa, kapan, dan alasannya.
ALTER TABLE pengeluaran
  ADD COLUMN IF NOT EXISTS dibatalkan_pada   timestamptz,
  ADD COLUMN IF NOT EXISTS dibatalkan_oleh   integer REFERENCES akun(akun_id),
  ADD COLUMN IF NOT EXISTS alasan_pembatalan text;

-- 2) Satu tagihan, satu kanal, maksimal SATU pengingat per hari (hari menurut WIB).
--    Ini yang mencegah pengingat ganda walau ada dua proses atau klik manual bersamaan.
--    (Kalau error "could not create unique index", berarti ada pengingat ganda di hari yang sama
--     pada data lama; beri tahu aku, jangan dipaksa.)
CREATE UNIQUE INDEX IF NOT EXISTS uq_pengingat_log_per_hari
  ON pengingat_log (tagihan_id, kanal, ((dikirim_pada AT TIME ZONE 'Asia/Jakarta')::date));

-- Cek hasil: harus keluar 3 kolom baru dan 1 indeks
SELECT column_name FROM information_schema.columns
 WHERE table_name = 'pengeluaran' AND column_name IN ('dibatalkan_pada','dibatalkan_oleh','alasan_pembatalan');
SELECT indexname FROM pg_indexes WHERE indexname = 'uq_pengingat_log_per_hari';

-- (Pembatalan, hanya jika perlu:
--    DROP INDEX uq_pengingat_log_per_hari;
--    ALTER TABLE pengeluaran DROP COLUMN dibatalkan_pada, DROP COLUMN dibatalkan_oleh, DROP COLUMN alasan_pembatalan;)
