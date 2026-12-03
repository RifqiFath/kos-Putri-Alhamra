-- JALANKAN SETELAH migrasi_paket4.sql. Ganti 'XX' dengan nomor kamar AC berdua (salah satu dari 17-20) setelah dipastikan pemilik.
-- Lihat dulu kamar dan tarifnya:
SELECT nomor_kamar, tipe, ac, harga_bulanan FROM kamar ORDER BY nomor_kamar;

-- 1) Tandai kamar AC (atau pemilik bisa lewat API: PATCH /api/v1/tarif/kamar/:id/ac {"ac": true})
-- UPDATE kamar SET ac = true WHERE nomor_kamar = 'XX';

-- 2) OPSIONAL: koreksi tagihan kamar AC yang BELUM dibayar sama sekali agar jadi Rp1.000.000 (tarif lama AC berdua)
-- Periksa dulu hasil SELECT, baru jalankan UPDATE.
-- SELECT t.tagihan_id, t.periode, t.jumlah FROM tagihan t JOIN hunian h ON h.hunian_id=t.hunian_id JOIN kamar k ON k.kamar_id=h.kamar_id
--  WHERE k.nomor_kamar='XX' AND t.status='belum_bayar' AND NOT EXISTS (SELECT 1 FROM pembayaran p WHERE p.tagihan_id=t.tagihan_id);
-- UPDATE tagihan t SET jumlah = 1000000, harga_per_bulan = 1000000
--  FROM hunian h, kamar k
--  WHERE h.hunian_id=t.hunian_id AND k.kamar_id=h.kamar_id AND k.nomor_kamar='XX'
--    AND t.status='belum_bayar' AND NOT EXISTS (SELECT 1 FROM pembayaran p WHERE p.tagihan_id=t.tagihan_id);
