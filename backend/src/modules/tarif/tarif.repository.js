const pool = require('../../config/db');

// Ambil seluruh daftar tarif beserta array diskon paketnya, diurutkan berdasarkan AC, tipe, dan tanggal berlaku
const ambilSemuaTarif = async () => {
  const { rows } = await pool.query(
    `SELECT t.tarif_id, t.ac, t.tipe, t.harga_per_bulan::bigint AS harga_per_bulan,
            to_char(t.berlaku_mulai, 'YYYY-MM-DD') AS berlaku_mulai, t.durasi_diizinkan,
            COALESCE((SELECT json_agg(json_build_object('durasi_bulan', d.durasi_bulan,
                                                        'potongan_per_bulan', d.potongan_per_bulan::bigint)
                                      ORDER BY d.durasi_bulan)
                        FROM tarif_diskon d WHERE d.tarif_id = t.tarif_id), '[]'::json) AS diskon
       FROM tarif t ORDER BY t.ac, t.tipe, t.berlaku_mulai`
  );
  return rows;
};

// Ambil data ringkas satu kamar berdasarkan kamar_id; kembalikan null jika tidak ditemukan
const ambilKamarById = async (kamarId) => {
  const { rows } = await pool.query(
    'SELECT kamar_id, nomor_kamar, tipe, ac, harga_bulanan FROM kamar WHERE kamar_id = $1',
    [kamarId]
  );
  return rows[0] || null;
};

// Perbarui status AC kamar (true/false) dan kembalikan data kamar terbaru atau null jika tidak ditemukan
const ubahStatusAcKamar = async (kamarId, ac) => {
  const { rows } = await pool.query(
    'UPDATE kamar SET ac = $1 WHERE kamar_id = $2 RETURNING kamar_id, nomor_kamar, tipe, ac',
    [ac, kamarId]
  );
  return rows[0] || null;
};

// Hitung jumlah tagihan yang belum lunas (belum_bayar, terlambat, atau sebagian) pada kamar tertentu
const hitungTagihanBelumLunas = async (kamarId) => {
  const { rows } = await pool.query(
    `SELECT count(*)::int AS jumlah FROM tagihan t JOIN hunian h ON h.hunian_id = t.hunian_id
      WHERE h.kamar_id = $1 AND t.status IN ('belum_bayar', 'terlambat', 'sebagian')`,
    [kamarId]
  );
  return rows[0].jumlah;
};

// Ambil detail hunian beserta informasi kamar terkait berdasarkan hunian_id; kembalikan null jika tidak ditemukan
const ambilHunianById = async (hunianId) => {
  const { rows } = await pool.query(
    `SELECT h.hunian_id, h.status, h.kamar_id, to_char(h.tanggal_masuk, 'YYYY-MM-DD') AS tanggal_masuk,
            h.durasi_bayar_bulan, k.nomor_kamar, k.tipe, k.ac, k.harga_bulanan
       FROM hunian h JOIN kamar k ON k.kamar_id = h.kamar_id WHERE h.hunian_id = $1`,
    [hunianId]
  );
  return rows[0] || null;
};

// Perbarui durasi paket pembayaran (dalam bulan) pada data hunian tertentu
const ubahDurasiPaketHunian = async (hunianId, durasi) => {
  await pool.query('UPDATE hunian SET durasi_bayar_bulan = $1 WHERE hunian_id = $2', [durasi, hunianId]);
};

// Periksa apakah ada penghuni aktif lain di kamar yang sama yang masuk lebih dulu (pemegang tagihan kamar); kembalikan boolean
const cekPenghuniLebihTua = async (kamarId, hunianId, tanggalMasuk) => {
  const { rows } = await pool.query(
    `SELECT 1 FROM hunian WHERE kamar_id = $1 AND status = 'aktif' AND hunian_id <> $2
        AND (tanggal_masuk < $3::date OR (tanggal_masuk = $3::date AND hunian_id < $2)) LIMIT 1`,
    [kamarId, hunianId, tanggalMasuk]
  );
  return rows.length > 0;
};

module.exports = {
  pool,
  ambilSemuaTarif,
  ambilKamarById,
  ubahStatusAcKamar,
  hitungTagihanBelumLunas,
  ambilHunianById,
  ubahDurasiPaketHunian,
  cekPenghuniLebihTua,
};
