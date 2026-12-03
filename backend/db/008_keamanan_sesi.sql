-- =====================================================================
-- Kos Putri Alhamra - 008: token lama otomatis tidak berlaku setelah password berubah
--
-- Setiap kali kolom akun.password berubah (ganti password sendiri, reset oleh pemilik,
-- atau UPDATE lewat SQL Editor), waktu perubahannya dicatat. Backend menolak token
-- yang dibuat SEBELUM waktu itu, jadi sesi lama di perangkat lain langsung keluar.
--
-- Supabase: SQL Editor > New query > tempel > Run. Aman dijalankan ulang.
-- =====================================================================

BEGIN;

ALTER TABLE akun ADD COLUMN IF NOT EXISTS password_diganti_pada TIMESTAMPTZ;

COMMENT ON COLUMN akun.password_diganti_pada IS
  'Waktu password terakhir berubah. Token lama tidak berlaku setelah waktu ini.';

CREATE OR REPLACE FUNCTION catat_password_diganti()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.password IS DISTINCT FROM OLD.password THEN
    NEW.password_diganti_pada := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_akun_password_diganti ON akun;
CREATE TRIGGER trg_akun_password_diganti
  BEFORE UPDATE OF password ON akun
  FOR EACH ROW EXECUTE FUNCTION catat_password_diganti();

COMMIT;

-- Cek: UPDATE akun SET password = password WHERE akun_id = 1;  -> tidak mengubah waktu (password sama)
-- SELECT username, password_diganti_pada FROM akun ORDER BY password_diganti_pada DESC NULLS LAST;
