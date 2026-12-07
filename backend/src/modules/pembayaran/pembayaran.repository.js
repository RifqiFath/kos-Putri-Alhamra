const pool = require('../../config/db');
const { supabase, BUCKET_BUKTI } = require('../../config/supabase');

// Jalankan fungsi callback di dalam satu transaksi database; batalkan semua perubahan (rollback) jika terjadi error
const dalamTransaksi = async (fn) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const hasil = await fn(client);
    await client.query('COMMIT');
    return hasil;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
};

// Kunci baris tagihan dengan FOR UPDATE agar dua permintaan bersamaan tidak saling menimpa; kembalikan data tagihan atau null
const kunciTagihan = async (client, id) => {
  const { rows } = await client.query(
    `SELECT t.tagihan_id, t.periode, t.jumlah_bulan, t.jumlah, t.status, h.kamar_id, k.nomor_kamar
       FROM tagihan t JOIN hunian h ON h.hunian_id = t.hunian_id JOIN kamar k ON k.kamar_id = h.kamar_id
      WHERE t.tagihan_id = $1 FOR UPDATE OF t`,
    [id]
  );
  return rows[0] || null;
};

// Periksa apakah akun penghuni sedang menempati kamar yang bersangkutan secara aktif; kembalikan boolean
const cekMilikKamar = async (client, akunId, kamarId) => {
  const { rows } = await client.query(
    `SELECT 1 FROM hunian hp JOIN penghuni pp ON pp.penghuni_id = hp.penghuni_id
      WHERE pp.akun_id = $1 AND hp.kamar_id = $2 AND hp.status = 'aktif'`,
    [akunId, kamarId]
  );
  return Boolean(rows[0]);
};

// Periksa apakah tagihan sudah memiliki pembayaran berstatus menunggu_verifikasi; kembalikan boolean
const cekPembayaranMenunggu = async (client, tagihanId) => {
  const { rows } = await client.query(
    "SELECT 1 FROM pembayaran WHERE tagihan_id = $1 AND status = 'menunggu_verifikasi'",
    [tagihanId]
  );
  return Boolean(rows[0]);
};

// Unggah buffer gambar bukti transfer ke bucket Supabase Storage; kembalikan objek error jika gagal atau null jika sukses
const unggahFileBukti = async (pathBukti, buf, tipe) => {
  const { error } = await supabase.storage
    .from(BUCKET_BUKTI)
    .upload(pathBukti, buf, { contentType: tipe, upsert: false });
  return error;
};

// Hapus file bukti transfer dari Supabase Storage berdasarkan path (abaikan error jika file tidak ada)
const hapusFileBukti = async (pathBukti) => {
  if (!pathBukti) return;
  await supabase.storage.from(BUCKET_BUKTI).remove([pathBukti]).catch(() => {});
};

// Simpan catatan pembayaran baru dengan metode QRIS ke tabel pembayaran
const simpanPembayaran = async (client, { tagihanId, jumlah, tanggalBayar, buktiBayar, catatan }) => {
  await client.query(
    `INSERT INTO pembayaran (tagihan_id, jumlah, tanggal_bayar, metode, bukti_bayar, catatan)
     VALUES ($1, $2, $3, 'qris', $4, $5)`,
    [tagihanId, jumlah, tanggalBayar, buktiBayar, catatan]
  );
};

// Ambil dan kunci data pembayaran terbaru yang berstatus menunggu_verifikasi untuk tagihan tertentu; kembalikan null jika tidak ada
const ambilPembayaranMenunggu = async (client, tagihanId) => {
  const { rows } = await client.query(
    `SELECT pembayaran_id, jumlah FROM pembayaran
      WHERE tagihan_id = $1 AND status = 'menunggu_verifikasi'
      ORDER BY pembayaran_id DESC LIMIT 1 FOR UPDATE`,
    [tagihanId]
  );
  return rows[0] || null;
};

// Tandai pembayaran sebagai diterima oleh pemilik dan catat waktu verifikasinya
const setujuiPembayaran = async (client, pembayaranId, akunId) => {
  await client.query(
    `UPDATE pembayaran SET status = 'diterima', diverifikasi_oleh = $2, diverifikasi_pada = now(),
            alasan_penolakan = NULL WHERE pembayaran_id = $1`,
    [pembayaranId, akunId]
  );
};

// Tandai pembayaran sebagai ditolak oleh pemilik beserta alasan penolakannya
const tolakPembayaran = async (client, pembayaranId, akunId, alasan) => {
  await client.query(
    `UPDATE pembayaran SET status = 'ditolak', diverifikasi_oleh = $2, diverifikasi_pada = now(),
            alasan_penolakan = $3 WHERE pembayaran_id = $1`,
    [pembayaranId, akunId, alasan]
  );
};

// Ubah status tagihan menjadi lunas dan perbarui timestamp updated_at
const tandaiTagihanLunas = async (client, tagihanId) => {
  await client.query("UPDATE tagihan SET status = 'lunas', updated_at = now() WHERE tagihan_id = $1", [tagihanId]);
};

module.exports = {
  pool,
  dalamTransaksi,
  kunciTagihan,
  cekMilikKamar,
  cekPembayaranMenunggu,
  unggahFileBukti,
  hapusFileBukti,
  simpanPembayaran,
  ambilPembayaranMenunggu,
  setujuiPembayaran,
  tolakPembayaran,
  tandaiTagihanLunas,
};
