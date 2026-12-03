-- =====================================================================
-- Kos Putri Alhamra - 012a: KOSONGKAN data sebelum memasang data dummy tim (seed.sql)
--
-- ⚠️  MENGHAPUS SEMUA DATA (akun, penghuni, kamar, tagihan, laporan, chat, dst.).
--     Struktur tabel, tarif, dan pengaturan pengingat TIDAK dihapus.
--     Sepakati dulu dengan tim sebelum dijalankan di Supabase bersama.
--
-- Urutan lengkap:
--   1. 012a_kosongkan_sebelum_seed.sql   (file ini)
--   2. seed.sql dari tim data            (data dummy)
--   3. faq_seed.sql dari tim data        (FAQ)
--   4. 012b_sesuaikan_setelah_seed.sql   (password, akun demo, kategori, timeline)
-- =====================================================================

DO $$
DECLARE
  t TEXT;
  daftar TEXT := '';
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'riwayat_laporan', 'riwayat_klasifikasi', 'foto', 'pekerjaan', 'pengeluaran', 'laporan',
    'pembayaran', 'pengingat_log', 'tagihan', 'prediksi_perpanjangan', 'hunian', 'penghuni',
    'notifikasi', 'riwayat_chat', 'kontrol_kebersihan', 'faq', 'kamar', 'akun'
  ] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      daftar := daftar || CASE WHEN daftar = '' THEN '' ELSE ', ' END || 'public.' || t;
    END IF;
  END LOOP;
  EXECUTE 'TRUNCATE ' || daftar || ' RESTART IDENTITY CASCADE';
  RAISE NOTICE 'Dikosongkan: %', daftar;
END $$;

-- seed.sql belum mengisi harga_sewa; diisi oleh 012b lalu diwajibkan lagi
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_name = 'hunian' AND column_name = 'harga_sewa') THEN
    ALTER TABLE hunian ALTER COLUMN harga_sewa DROP NOT NULL;
  END IF;
END $$;
