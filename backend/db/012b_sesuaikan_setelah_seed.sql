-- =====================================================================
-- Kos Putri Alhamra - 012b: sesuaikan data dummy tim (seed.sql) dengan aplikasi
-- Jalankan SETELAH seed.sql dan faq_seed.sql. Aman dijalankan ulang.
--
-- Yang dilakukan:
--   1. Kategori laporan 'air' (nama dari tim AI) -> 'plumbing' (nama di aplikasi)
--   2. hunian.harga_sewa diisi dari harga kamar (semua kontrak dummy memakai harga lama)
--   3. Semua password diisi 'password123' (seed berisi teks GANTI_DENGAN_HASH_DARI_BACKEND)
--   4. Akun demo tombol login cepat: pemilik@ / penjaga@ / penghuni@ / kebersihan@alhamra.test
--   5. Nomor HP pemilik & penjaga yang kembar dengan penghuni dibedakan
--   6. Timeline (riwayat_laporan) untuk laporan dari seed
--   7. Kategori pengeluaran disamakan dengan modul keuangan
--      (listrik_air, gaji_staff, perbaikan, kebersihan, lain_lain)
-- =====================================================================

BEGIN;

-- 1. Kategori
UPDATE laporan SET kategori = 'plumbing' WHERE kategori = 'air';

-- 2. Harga sewa per hunian
UPDATE hunian h
   SET harga_sewa = k.harga_bulanan
  FROM kamar k
 WHERE k.kamar_id = h.kamar_id AND h.harga_sewa IS NULL;
ALTER TABLE hunian ALTER COLUMN harga_sewa SET NOT NULL;

-- 3. Password semua akun dummy = password123 (hanya yang masih teks pengganti)
UPDATE akun
   SET password = extensions.crypt('password123', extensions.gen_salt('bf', 10))
 WHERE password = 'GANTI_DENGAN_HASH_DARI_BACKEND';

-- 4. Akun demo (dipakai tombol "Masuk sebagai ..." di halaman login)
UPDATE akun SET username = 'pemilik@alhamra.test', nama = 'Hj. Siti Rahmah'
 WHERE username = 'pemilik@example.com';
UPDATE akun SET username = 'penjaga@alhamra.test', nama = 'Pak Darman'
 WHERE username = 'penjaga1@example.com';

-- Penghuni demo: penghuni aktif di kamar bernomor terkecil
UPDATE akun SET username = 'penghuni@alhamra.test', nama = 'Ayu Lestari'
 WHERE akun_id = (
   SELECT p.akun_id FROM hunian h
     JOIN penghuni p ON p.penghuni_id = h.penghuni_id
     JOIN kamar k ON k.kamar_id = h.kamar_id
    WHERE h.status = 'aktif'
    ORDER BY k.nomor_kamar LIMIT 1)
   AND NOT EXISTS (SELECT 1 FROM akun WHERE username = 'penghuni@alhamra.test');

INSERT INTO akun (username, password, nama, no_hp, role, is_active)
VALUES ('kebersihan@alhamra.test', extensions.crypt('password123', extensions.gen_salt('bf', 10)),
        'Siti Aminah', '081200000201', 'kebersihan', TRUE)
ON CONFLICT (username) DO NOTHING;

-- 5. Nomor HP
UPDATE akun SET no_hp = '081200000001' WHERE username = 'pemilik@alhamra.test';
UPDATE akun SET no_hp = '081200000101' WHERE username = 'penjaga@alhamra.test';
UPDATE akun SET no_hp = '081200000102' WHERE username = 'penjaga2@example.com';

-- 6. Timeline laporan (sama dengan isian di 009, hanya untuk laporan yang belum punya riwayat)
WITH lama AS (
  SELECT l.* FROM laporan l
   WHERE NOT EXISTS (SELECT 1 FROM riwayat_laporan r WHERE r.laporan_id = l.laporan_id)
)
INSERT INTO riwayat_laporan (laporan_id, aksi, oleh_akun_id, catatan, created_at)
SELECT laporan_id, 'dibuat', pelapor_id, NULL, created_at FROM lama
UNION ALL
SELECT p.laporan_id, 'ditugaskan', NULL, 'Ditugaskan ke ' || a.nama,
       GREATEST(lama.created_at + interval '1 second',
                LEAST(p.created_at, lama.updated_at - interval '1 second'))
  FROM lama JOIN pekerjaan p ON p.laporan_id = lama.laporan_id
  JOIN akun a ON a.akun_id = p.penjaga_id
UNION ALL
SELECT lama.laporan_id, lama.status, p.penjaga_id, 'Tercatat sebelum fitur riwayat aktif',
       GREATEST(lama.updated_at, lama.created_at + interval '2 second')
  FROM lama LEFT JOIN pekerjaan p ON p.laporan_id = lama.laporan_id
 WHERE lama.status IN ('diproses', 'selesai', 'ditolak', 'dibatalkan');

-- 7. Kategori pengeluaran (rincian asli tetap terbaca di keterangan)
UPDATE pengeluaran
   SET keterangan = CASE
         WHEN kategori IN ('listrik', 'air', 'internet')
              AND COALESCE(keterangan, '') NOT ILIKE kategori || '%'
           THEN initcap(kategori) || COALESCE(': ' || NULLIF(keterangan, ''), '')
         ELSE keterangan END,
       kategori = CASE kategori
         WHEN 'listrik' THEN 'listrik_air'
         WHEN 'air' THEN 'listrik_air'
         WHEN 'gaji penjaga' THEN 'gaji_staff'
         WHEN 'internet' THEN 'lain_lain'
         ELSE kategori END
 WHERE kategori IN ('listrik', 'air', 'gaji penjaga', 'internet');
UPDATE pengeluaran SET kategori = 'lain_lain'
 WHERE kategori NOT IN ('listrik_air', 'gaji_staff', 'perbaikan', 'kebersihan', 'lain_lain');

COMMIT;

-- Cek hasil
SELECT
  (SELECT COUNT(*) FROM akun)                                            AS akun,
  (SELECT COUNT(*) FROM akun WHERE username LIKE '%@alhamra.test')       AS akun_demo,
  (SELECT COUNT(*) FROM hunian WHERE status = 'aktif')                   AS hunian_aktif,
  (SELECT COUNT(*) FROM laporan WHERE kategori = 'air')                  AS kategori_air_tersisa,
  (SELECT COUNT(*) FROM laporan WHERE kategori = 'lainnya')              AS laporan_lain_lain,
  (SELECT COUNT(*) FROM riwayat_laporan)                                 AS baris_timeline,
  (SELECT string_agg(DISTINCT kategori, ', ') FROM pengeluaran)          AS kategori_pengeluaran,
  (SELECT COUNT(*) FROM akun WHERE password = 'GANTI_DENGAN_HASH_DARI_BACKEND') AS password_belum_diisi;
