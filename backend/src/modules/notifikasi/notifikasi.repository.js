const pool = require('../../config/db');

/**
 * Mengambil daftar notifikasi terbaru milik akun tertentu dari database.
 * @param {number} akunId - ID akun pemilik notifikasi.
 * @param {boolean} hanyaBelumDibaca - Jika true, hanya mengambil notifikasi yang belum dibaca.
 * @returns {Promise<Array<Object>>} Daftar maksimal 30 notifikasi diurutkan dari yang terbaru.
 */
const ambilDaftarNotifikasi = async (akunId, hanyaBelumDibaca) => {
  const { rows } = await pool.query(
    `SELECT notifikasi_id, judul, pesan, tipe, is_read, created_at,
            to_jsonb(n) ->> 'tautan' AS tautan
       FROM notifikasi n
      WHERE akun_id = $1 AND ($2::boolean IS FALSE OR is_read = FALSE)
      ORDER BY created_at DESC, notifikasi_id DESC
      LIMIT 30`,
    [akunId, hanyaBelumDibaca]
  );
  return rows;
};

/**
 * Menghitung jumlah notifikasi yang belum dibaca untuk akun tertentu.
 * @param {number} akunId - ID akun pemilik notifikasi.
 * @returns {Promise<number>} Jumlah notifikasi yang belum dibaca.
 */
const hitungBelumDibaca = async (akunId) => {
  const { rows } = await pool.query(
    'SELECT COUNT(*)::int AS n FROM notifikasi WHERE akun_id = $1 AND is_read = FALSE',
    [akunId]
  );
  return rows[0].n;
};

/**
 * Menandai satu notifikasi milik akun tertentu sebagai sudah dibaca.
 * @param {number} notifikasiId - ID notifikasi yang akan diperbarui.
 * @param {number} akunId - ID akun pemilik notifikasi.
 * @returns {Promise<number>} Jumlah baris yang terpengaruh (0 jika tidak ditemukan).
 */
const tandaiSatuDibaca = async (notifikasiId, akunId) => {
  const { rowCount } = await pool.query(
    'UPDATE notifikasi SET is_read = TRUE WHERE notifikasi_id = $1 AND akun_id = $2',
    [notifikasiId, akunId]
  );
  return rowCount;
};

/**
 * Menandai seluruh notifikasi yang belum dibaca milik akun tertentu sebagai sudah dibaca.
 * @param {number} akunId - ID akun pemilik notifikasi.
 * @returns {Promise<number>} Jumlah notifikasi yang berhasil diperbarui.
 */
const tandaiSemuaDibaca = async (akunId) => {
  const { rowCount } = await pool.query(
    'UPDATE notifikasi SET is_read = TRUE WHERE akun_id = $1 AND is_read = FALSE',
    [akunId]
  );
  return rowCount;
};

module.exports = {
  ambilDaftarNotifikasi,
  hitungBelumDibaca,
  tandaiSatuDibaca,
  tandaiSemuaDibaca,
};
