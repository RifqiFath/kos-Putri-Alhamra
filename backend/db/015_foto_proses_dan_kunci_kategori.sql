-- =====================================================================
-- Kos Putri Alhamra - 015: foto "saat dikerjakan" + kunci koreksi kategori
-- 1. Jenis foto baru 'proses' (foto saat penjaga mulai mengerjakan), sehingga satu
--    laporan bisa punya 3 foto: kondisi awal, saat dikerjakan, hasil perbaikan.
-- 2. Laporan yang sudah mulai ditangani (bukan 'menunggu') tidak lagi perlu ditinjau,
-- =====================================================================

BEGIN;

ALTER TABLE foto DROP CONSTRAINT IF EXISTS foto_jenis_check;
ALTER TABLE foto ADD CONSTRAINT foto_jenis_check
  CHECK (jenis IN ('kerusakan', 'proses', 'hasil_perbaikan'));

ALTER TABLE laporan DISABLE TRIGGER USER; -- jangan ubah updated_at laporan lama
UPDATE laporan SET perlu_ditinjau = FALSE
 WHERE perlu_ditinjau AND status <> 'menunggu';
ALTER TABLE laporan ENABLE TRIGGER USER;

COMMIT;

SELECT
  pg_get_constraintdef(oid) AS aturan_jenis_foto,
  (SELECT COUNT(*) FROM laporan WHERE perlu_ditinjau) AS laporan_perlu_ditinjau
  FROM pg_constraint WHERE conname = 'foto_jenis_check';
