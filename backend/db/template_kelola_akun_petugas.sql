-- =====================================================================
-- TEMPLATE kelola akun PENJAGA & PETUGAS KEBERSIHAN lewat Supabase SQL Editor
--
-- Cara pakai: JANGAN Run seluruh file. Salin SATU blok yang dibutuhkan ke
-- query baru, ganti nilai di dalam tanda kutip, lalu Run.
-- Role yang boleh: 'penjaga' atau 'kebersihan'.
-- Password minimal 8 karakter. Minta petugas menggantinya lewat menu
-- Ganti Password setelah login pertama.
-- =====================================================================


-- ---------------------------------------------------------------------
-- A. Lihat semua akun petugas
-- ---------------------------------------------------------------------
SELECT akun_id, nama, username AS email, no_hp, role, is_active, created_at
  FROM akun
 WHERE role IN ('penjaga', 'kebersihan')
 ORDER BY role, is_active DESC, nama;


-- ---------------------------------------------------------------------
-- B. Tambah akun baru
--    Satu orang = satu akun. Petugas baru SELALU dibuatkan akun baru,
--    jangan memakai ulang akun petugas yang sudah berhenti.
-- ---------------------------------------------------------------------
INSERT INTO akun (username, password, nama, no_hp, role)
VALUES (
  LOWER('emailpetugas@gmail.com'),                                   -- email untuk login
  extensions.crypt('PasswordAwal123', extensions.gen_salt('bf', 10)), -- password awal
  'Nama Lengkap Petugas',
  '081200000000',
  'kebersihan'                                                       -- 'penjaga' / 'kebersihan'
)
RETURNING akun_id, username AS email, role;


-- ---------------------------------------------------------------------
-- B2. (KHUSUS DEMO) Akun petugas kebersihan untuk uji coba
--     email: kebersihan@alhamra.id   password: password123
-- ---------------------------------------------------------------------
INSERT INTO akun (username, password, nama, no_hp, role)
VALUES ('kebersihan@alhamra.id',
        extensions.crypt('password123', extensions.gen_salt('bf', 10)),
        'Siti Aminah', '081200000099', 'kebersihan')
ON CONFLICT (username) DO NOTHING
RETURNING akun_id, username AS email, role;


-- ---------------------------------------------------------------------
-- C. Reset password (petugas yang SAMA lupa password)
-- ---------------------------------------------------------------------
UPDATE akun
   SET password = extensions.crypt('PasswordBaru123', extensions.gen_salt('bf', 10))
 WHERE username = LOWER('emailpetugas@gmail.com')
   AND role IN ('penjaga', 'kebersihan')
RETURNING akun_id, nama, username AS email;


-- ---------------------------------------------------------------------
-- D. Petugas berhenti -> nonaktifkan akunnya (riwayat tetap tersimpan)
--    Untuk PENJAGA: tugas perbaikan yang belum selesai dipindah dulu ke
--    penjaga lain. Isi dua email di bawah. Untuk petugas kebersihan,
--    bagian pindah tugas tidak mengubah apa pun.
-- ---------------------------------------------------------------------
BEGIN;

WITH lama AS (
  SELECT akun_id FROM akun WHERE username = LOWER('penjaga.berhenti@gmail.com')
), pengganti AS (
  SELECT akun_id FROM akun
   WHERE username = LOWER('penjaga.pengganti@gmail.com')
     AND role = 'penjaga' AND is_active
)
UPDATE pekerjaan p
   SET penjaga_id = (SELECT akun_id FROM pengganti)
 WHERE p.penjaga_id = (SELECT akun_id FROM lama)
   AND p.status <> 'selesai'
   AND EXISTS (SELECT 1 FROM pengganti)
RETURNING p.pekerjaan_id, p.laporan_id;

UPDATE akun SET is_active = FALSE
 WHERE username = LOWER('penjaga.berhenti@gmail.com')
   AND role IN ('penjaga', 'kebersihan')
   -- batal kalau masih ada tugas yang belum dipindah (email pengganti salah/kosong)
   AND NOT EXISTS (SELECT 1 FROM pekerjaan p
                    WHERE p.penjaga_id = akun.akun_id AND p.status <> 'selesai')
RETURNING akun_id, nama, is_active;
-- Kalau hasil UPDATE terakhir 0 baris: masih ada tugas aktif. Cek email pengganti.

COMMIT;


-- ---------------------------------------------------------------------
-- E. Petugas yang SAMA kembali bekerja -> aktifkan lagi
-- ---------------------------------------------------------------------
UPDATE akun SET is_active = TRUE
 WHERE username = LOWER('emailpetugas@gmail.com')
   AND role IN ('penjaga', 'kebersihan')
RETURNING akun_id, nama, is_active;


-- ---------------------------------------------------------------------
-- F. Ganti email login (contoh: petugas ganti alamat email)
-- ---------------------------------------------------------------------
UPDATE akun SET username = LOWER('emailbaru@gmail.com')
 WHERE username = LOWER('emaillama@gmail.com')
   AND role IN ('penjaga', 'kebersihan')
RETURNING akun_id, nama, username AS email;
