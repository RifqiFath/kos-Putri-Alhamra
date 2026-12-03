-- Paket 4: tarif lama/baru, kolom AC, paket bayar 1/2/3/6 bulan + diskon.
-- Aman dijalankan berulang (IF NOT EXISTS / ON CONFLICT DO NOTHING). Jalankan SETELAH migrasi_paket1 dan migrasi_paket2.
-- Tidak mengubah data yang sudah ada.

-- 1. Kamar ber-AC atau tidak. Semua kamar awalnya tanpa AC; tandai kamar AC dengan satu baris UPDATE
--    (lihat DAFTAR_PERUBAHAN.md) atau lewat endpoint PATCH /api/v1/tarif/kamar/:kamarId/ac.
ALTER TABLE kamar ADD COLUMN IF NOT EXISTS ac boolean NOT NULL DEFAULT false;

-- 2. Paket bayar per hunian: berapa bulan sekali penghuni membayar sekaligus.
ALTER TABLE hunian ADD COLUMN IF NOT EXISTS durasi_bayar_bulan smallint NOT NULL DEFAULT 1
  CONSTRAINT hunian_durasi_bayar_chk CHECK (durasi_bayar_bulan IN (1, 2, 3, 6));

-- 3. Satu tagihan bisa mencakup beberapa bulan. Data lama otomatis 1 bulan.
ALTER TABLE tagihan ADD COLUMN IF NOT EXISTS jumlah_bulan smallint NOT NULL DEFAULT 1
  CONSTRAINT tagihan_jumlah_bulan_chk CHECK (jumlah_bulan BETWEEN 1 AND 12);
ALTER TABLE tagihan ADD COLUMN IF NOT EXISTS harga_per_bulan numeric;
ALTER TABLE tagihan ADD COLUMN IF NOT EXISTS potongan_per_bulan numeric NOT NULL DEFAULT 0;

-- 4. Tarif. Harga yang dipakai penghuni ditentukan oleh TANGGAL MASUK-nya:
--    baris dengan berlaku_mulai terbaru yang tidak melebihi tanggal masuk.
CREATE TABLE IF NOT EXISTS tarif (
  tarif_id          serial PRIMARY KEY,
  ac                boolean  NOT NULL,
  tipe              varchar(20) NOT NULL CHECK (tipe IN ('sendiri', 'berdua')),
  harga_per_bulan   numeric  NOT NULL CHECK (harga_per_bulan > 0),
  berlaku_mulai     date     NOT NULL,
  durasi_diizinkan  smallint[] NOT NULL DEFAULT '{1,2,3,6}',
  UNIQUE (ac, tipe, berlaku_mulai)
);

-- 5. Potongan per bulan menurut paket, melekat pada satu baris tarif.
CREATE TABLE IF NOT EXISTS tarif_diskon (
  tarif_id            int      NOT NULL REFERENCES tarif(tarif_id) ON DELETE CASCADE,
  durasi_bulan        smallint NOT NULL CHECK (durasi_bulan IN (2, 3, 6)),
  potongan_per_bulan  numeric  NOT NULL CHECK (potongan_per_bulan >= 0),
  PRIMARY KEY (tarif_id, durasi_bulan)
);

-- 6. Data tarif dari pemilik. Harga lama berlaku sejak awal, harga baru mulai 1 Januari 2027.
INSERT INTO tarif (ac, tipe, harga_per_bulan, berlaku_mulai, durasi_diizinkan) VALUES
  (false, 'sendiri',  700000, '2000-01-01', '{1,2,3,6}'),
  (false, 'berdua',   900000, '2000-01-01', '{1,2,3,6}'),
  (true,  'berdua',  1000000, '2000-01-01', '{1,2,3,6}'),
  (false, 'sendiri',  800000, '2027-01-01', '{1,2,3,6}'),
  (false, 'berdua',  1100000, '2027-01-01', '{1,2,3,6}'),
  (true,  'berdua',  1500000, '2027-01-01', '{1,2,3,6}'),
  (true,  'sendiri', 1300000, '2027-01-01', '{2,6}')   -- AC sendiri: wajib bayar per 2 bulan
ON CONFLICT (ac, tipe, berlaku_mulai) DO NOTHING;

-- 7. Diskon hanya untuk harga baru non-AC (kamar kipas). Kamar AC dan harga lama tidak dapat potongan.
--    CATATAN: potongan non-AC BERDUA (baris kedua) adalah asumsi, belum dikonfirmasi pemilik.
INSERT INTO tarif_diskon (tarif_id, durasi_bulan, potongan_per_bulan)
SELECT t.tarif_id, d.durasi_bulan, d.potongan
  FROM tarif t
  CROSS JOIN (VALUES (2, 10000), (3, 20000), (6, 40000)) AS d(durasi_bulan, potongan)
 WHERE t.ac = false AND t.berlaku_mulai = '2027-01-01'
ON CONFLICT (tarif_id, durasi_bulan) DO NOTHING;
