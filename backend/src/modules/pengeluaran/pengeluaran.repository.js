const pool = require('../../config/db');

/**
 * Menyimpan catatan pengeluaran baru ke database.
 * @param {Object} param - Data pengeluaran (kategori, nominal, tanggal, keterangan, dicatatOleh).
 * @returns {Promise<Object>} Baris pengeluaran yang baru disimpan beserta tanggal terformat YYYY-MM-DD.
 */
const simpanPengeluaran = async ({ kategori, nominal, tanggal, keterangan, dicatatOleh }) => {
  const { rows } = await pool.query(
    `INSERT INTO pengeluaran (kategori, jumlah, tanggal, keterangan, dicatat_oleh)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING pengeluaran_id, kategori, jumlah, keterangan, to_char(tanggal, 'YYYY-MM-DD') AS tanggal`,
    [kategori, nominal, tanggal, keterangan || null, dicatatOleh]
  );
  return rows[0];
};

/**
 * Membatalkan pengeluaran secara soft-delete dengan mengisi waktu, pelaku, dan alasan pembatalan
 * selama pengeluaran tersebut belum pernah dibatalkan sebelumnya.
 * @param {number} id - ID pengeluaran yang akan dibatalkan.
 * @param {number} dibatalkanOleh - ID akun pemilik yang membatalkan.
 * @param {string} alasan - Alasan pembatalan pengeluaran.
 * @returns {Promise<Object|null>} Baris pengeluaran yang dibatalkan, atau null jika tidak ditemukan / sudah dibatalkan.
 */
const batalkanPengeluaran = async (id, dibatalkanOleh, alasan) => {
  const { rows } = await pool.query(
    `UPDATE pengeluaran
        SET dibatalkan_pada = now(), dibatalkan_oleh = $2, alasan_pembatalan = $3
      WHERE pengeluaran_id = $1 AND dibatalkan_pada IS NULL
     RETURNING pengeluaran_id, kategori, jumlah, keterangan, to_char(tanggal, 'YYYY-MM-DD') AS tanggal`,
    [id, dibatalkanOleh, alasan]
  );
  return rows[0] || null;
};

/**
 * Memeriksa apakah data pengeluaran dengan ID tertentu ada di database (termasuk yang sudah dibatalkan).
 * @param {number} id - ID pengeluaran.
 * @returns {Promise<boolean>} True jika record ditemukan, false jika tidak ada.
 */
const cekPengeluaranAda = async (id) => {
  const { rows } = await pool.query('SELECT 1 FROM pengeluaran WHERE pengeluaran_id = $1', [id]);
  return Boolean(rows[0]);
};

module.exports = {
  simpanPengeluaran,
  batalkanPengeluaran,
  cekPengeluaranAda,
};
