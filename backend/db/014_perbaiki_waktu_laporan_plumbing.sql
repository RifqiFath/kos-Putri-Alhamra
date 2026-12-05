-- =====================================================================
-- Kos Putri Alhamra - 014: perbaiki waktu laporan plumbing dari data dummy
--
-- Masalah: 012b versi lama mengganti kategori 'air' -> 'plumbing' dengan UPDATE biasa,
-- sehingga trigger mengisi laporan.updated_at dengan waktu saat 012b dijalankan.
-- Akibatnya 78 laporan plumbing (id 1-477 dari seed) tampak baru diubah, timeline
-- "selesai"-nya tercatat di hari itu, dan rata-rata lama penyelesaian jadi ratusan hari.
--
-- Perbaikan: di data seed, laporan.updated_at selalu sama dengan pekerjaan.updated_at,
-- jadi nilai itu dikembalikan dari tabel pekerjaan, lalu timeline dihitung ulang.
-- Hanya menyentuh laporan dari seed (id <= 477). Aman dijalankan ulang.
-- =====================================================================

BEGIN;

ALTER TABLE laporan DISABLE TRIGGER USER;

UPDATE laporan l
   SET updated_at = p.updated_at
  FROM pekerjaan p
 WHERE p.laporan_id = l.laporan_id
   AND l.laporan_id <= 477
   AND l.kategori = 'plumbing'
   AND l.updated_at <> p.updated_at;

ALTER TABLE laporan ENABLE TRIGGER USER;

-- Timeline hasil isian otomatis (bukan aksi sungguhan dari aplikasi) dihitung ulang
UPDATE riwayat_laporan r
   SET created_at = GREATEST(l.updated_at, l.created_at + interval '2 second')
  FROM laporan l
 WHERE r.laporan_id = l.laporan_id
   AND l.laporan_id <= 477 AND l.kategori = 'plumbing'
   AND r.catatan = 'Tercatat sebelum fitur riwayat aktif';

UPDATE riwayat_laporan r
   SET created_at = GREATEST(l.created_at + interval '1 second',
                             LEAST(p.created_at, l.updated_at - interval '1 second'))
  FROM laporan l
  JOIN pekerjaan p ON p.laporan_id = l.laporan_id
 WHERE r.laporan_id = l.laporan_id
   AND l.laporan_id <= 477 AND l.kategori = 'plumbing'
   AND r.aksi = 'ditugaskan' AND r.oleh_akun_id IS NULL;

COMMIT;

-- Cek: rata-rata lama penyelesaian per kategori (harus beberapa hari, bukan ratusan)
SELECT l.kategori,
       ROUND(AVG(EXTRACT(EPOCH FROM (r.created_at - l.created_at)) / 86400)::numeric, 1) AS rata_hari_selesai
  FROM laporan l
  JOIN riwayat_laporan r ON r.laporan_id = l.laporan_id AND r.aksi = 'selesai'
 GROUP BY 1 ORDER BY 1;
