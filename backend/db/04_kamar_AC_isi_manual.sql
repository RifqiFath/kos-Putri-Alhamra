-- JALANKAN SETELAH migrasi_paket4.sql. Ganti 'XX' dengan nomor kamar AC berdua (salah satu dari 17-20) setelah dipastikan pemilik.
-- Lihat dulu kamar dan tarifnya:
SELECT nomor_kamar, tipe, ac, harga_bulanan FROM kamar ORDER BY nomor_kamar;
