-- =====================================================================
-- Kos Putri Alhamra - 011: tanda "perlu ditinjau" pada laporan + riwayat chatbot
-- Jalankan SETELAH 009_penyempurnaan_laporan.sql.
-- Supabase: SQL Editor > New query > tempel seluruh isi > Run. Aman dijalankan ulang.
-- =====================================================================

-- 1. Tanda dari model AI: tebakan kurang yakin (atau hasil simulasi) -> pemilik/penjaga perlu cek
ALTER TABLE laporan ADD COLUMN IF NOT EXISTS perlu_ditinjau BOOLEAN NOT NULL DEFAULT FALSE;

-- Laporan lama yang masih berjalan dan kategorinya dari simulasi -> tandai perlu ditinjau
UPDATE laporan l
   SET perlu_ditinjau = TRUE
 WHERE l.status IN ('menunggu', 'diproses')
   AND NOT l.perlu_ditinjau
   AND NOT EXISTS (SELECT 1 FROM riwayat_laporan r
                    WHERE r.laporan_id = l.laporan_id AND r.aksi = 'kategori_dikoreksi')
   AND (SELECT rk.versi_model FROM riwayat_klasifikasi rk
         WHERE rk.laporan_id = l.laporan_id
         ORDER BY rk.klasifikasi_id DESC LIMIT 1) = 'simulasi-frontend';

CREATE INDEX IF NOT EXISTS idx_laporan_perlu_ditinjau ON laporan (perlu_ditinjau) WHERE perlu_ditinjau;

-- 2. Jenis kejadian baru di timeline: 'ditinjau' (tebakan AI dikonfirmasi benar)
ALTER TABLE riwayat_laporan DROP CONSTRAINT IF EXISTS riwayat_laporan_aksi_cek;
ALTER TABLE riwayat_laporan ADD CONSTRAINT riwayat_laporan_aksi_cek CHECK (aksi IN (
  'dibuat', 'diedit', 'ditugaskan', 'diproses', 'selesai', 'ditolak', 'dibatalkan',
  'kategori_dikoreksi', 'ditinjau'
));

-- 3. Riwayat chatbot: indeks untuk mengambil pesan per sesi secara berurutan
--    (kolom akun_id sudah ditambahkan oleh 002; baris ini hanya berjaga-jaga)
ALTER TABLE riwayat_chat ADD COLUMN IF NOT EXISTS akun_id INT REFERENCES akun (akun_id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_riwayat_chat_sesi_waktu ON riwayat_chat (session_id, created_at);

-- Cek hasil
SELECT
  (SELECT COUNT(*) FROM laporan WHERE perlu_ditinjau) AS laporan_perlu_ditinjau,
  EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_riwayat_chat_sesi_waktu') AS indeks_chat_ada;
