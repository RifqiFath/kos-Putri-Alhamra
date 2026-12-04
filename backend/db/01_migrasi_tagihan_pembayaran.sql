
-- 1) Bukti transfer dikirim frontend sebagai gambar base64 (bisa beberapa MB), jadi kolom harus text.
--    Mengubah varchar -> text tidak menghilangkan data. Kalau sudah text, perintah ini tidak berefek.
ALTER TABLE pembayaran ALTER COLUMN bukti_bayar TYPE text;

-- 2) Satu tagihan hanya boleh punya SATU pembayaran berstatus "menunggu_verifikasi" pada satu waktu.
--    Ini pagar terakhir di database kalau ada dua unggahan yang masuk bersamaan.
--    (Kalau perintah ini error "could not create unique index", artinya sudah ada tagihan dengan
--     lebih dari satu pembayaran menunggu; beri tahu aku, jangan dipaksa.)
CREATE UNIQUE INDEX IF NOT EXISTS uq_pembayaran_menunggu_per_tagihan
  ON pembayaran (tagihan_id) WHERE status = 'menunggu_verifikasi';

-- Cek hasil: kolom bukti_bayar harus bertipe text, dan indeks harus tercantum
SELECT column_name, data_type FROM information_schema.columns
 WHERE table_name = 'pembayaran' AND column_name = 'bukti_bayar';
SELECT indexname FROM pg_indexes WHERE indexname = 'uq_pembayaran_menunggu_per_tagihan';

-- (Pembatalan, hanya jika perlu:  DROP INDEX uq_pembayaran_menunggu_per_tagihan;)
