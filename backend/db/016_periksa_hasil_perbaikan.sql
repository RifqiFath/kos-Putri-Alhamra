-- =====================================================================
-- Setelah penjaga menandai laporan 'selesai', pemilik bisa:
--   - Terima hasil          -> hasil_diterima_pada diisi, timeline 'hasil_diterima'
--   - Minta perbaikan ulang -> laporan kembali 'diproses', timeline 'perbaikan_ulang' + alasan
-- Laporan yang sudah selesai sebelum fitur ini dianggap sudah diterima.
-- =====================================================================

BEGIN;

-- Kolom baru. Laporan yang sudah 'selesai' SEBELUM fitur ini ada dianggap sudah diterima
-- (kalau tidak, ratusan laporan lama dari data dummy akan menunggu diperiksa pemilik).
-- Pengisian ini hanya terjadi saat kolom pertama kali dibuat, jadi aman dijalankan ulang.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema = 'public' AND table_name = 'laporan'
                    AND column_name = 'hasil_diterima_pada') THEN
    ALTER TABLE laporan ADD COLUMN hasil_diterima_pada TIMESTAMPTZ;
    ALTER TABLE laporan ADD COLUMN hasil_diterima_oleh INT REFERENCES akun (akun_id);
    ALTER TABLE laporan DISABLE TRIGGER USER; -- jangan ubah updated_at laporan lama
    UPDATE laporan SET hasil_diterima_pada = updated_at WHERE status = 'selesai';
    ALTER TABLE laporan ENABLE TRIGGER USER;
  END IF;
END $$;

ALTER TABLE riwayat_laporan DROP CONSTRAINT IF EXISTS riwayat_laporan_aksi_cek;
ALTER TABLE riwayat_laporan ADD CONSTRAINT riwayat_laporan_aksi_cek CHECK (aksi IN (
  'dibuat', 'diedit', 'ditugaskan', 'diproses', 'selesai', 'ditolak', 'dibatalkan',
  'kategori_dikoreksi', 'ditinjau', 'hasil_diterima', 'perbaikan_ulang'
));

COMMIT;

-- Cek hasil
SELECT
  EXISTS (SELECT 1 FROM information_schema.columns
           WHERE table_name = 'laporan' AND column_name = 'hasil_diterima_pada') AS kolom_hasil_ada,
  (SELECT COUNT(*) FROM laporan WHERE status = 'selesai' AND hasil_diterima_pada IS NULL) AS menunggu_diperiksa_pemilik;
