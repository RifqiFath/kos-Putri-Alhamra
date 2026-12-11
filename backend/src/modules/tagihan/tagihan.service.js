const pool = require('../../config/db');
const { ambilTagihan, terbitkanTagihan } = require('../../services/tagihanService');

const STATUS_UI = ['belum_bayar', 'menunggu_verifikasi', 'lunas', 'ditolak'];

/**
 * Membuat objek Error dengan properti statusCode HTTP untuk ditangani oleh controller.
 * @param {number} status - Kode status HTTP.
 * @param {string} pesan - Pesan galat yang akan dikirim ke klien.
 * @returns {Error} Instance Error yang dilengkapi statusCode.
 */
const buatGalat = (status, pesan) => {
  const err = new Error(pesan);
  err.statusCode = status;
  return err;
};

/**
 * Mengambil daftar tagihan sesuai hak akses akun dan memfilter berdasarkan status UI bila diberikan.
 * @param {Object} params - Parameter pencarian (`akunId`, `role`, dan `status` opsional).
 * @returns {Promise<Array<Object>>} Daftar tagihan yang sesuai.
 */
const ambilDaftar = async ({ akunId, role, status }) => {
  if (status && !STATUS_UI.includes(status)) {
    throw buatGalat(400, 'Filter status tidak dikenal');
  }
  let data = await ambilTagihan(pool, { akunId, role });
  if (status) data = data.filter((t) => t.status === status);
  return data;
};

/**
 * Mengambil detail satu tagihan beserta bukti pembayarannya berdasarkan ID dan hak akses pengguna.
 * @param {Object} params - Parameter pencarian (`idMentah`, `akunId`, `role`).
 * @returns {Promise<Object>} Objek detail tagihan.
 */
const ambilDetail = async ({ idMentah, akunId, role }) => {
  const id = Number(idMentah);
  if (!Number.isInteger(id) || id <= 0) {
    throw buatGalat(400, 'ID tagihan tidak valid');
  }
  const [data] = await ambilTagihan(pool, {
    akunId,
    role,
    id,
    sertakanBukti: true,
  });
  if (!data) {
    throw buatGalat(404, 'Tagihan tidak ditemukan');
  }
  return data;
};

/**
 * Menerbitkan tagihan bulanan baru secara manual untuk seluruh hunian aktif yang belum memiliki tagihan bulan berjalan.
 * @returns {Promise<Array<Object>>} Daftar tagihan baru yang berhasil diterbitkan.
 */
const terbitkanManual = async () => {
  return terbitkanTagihan();
};

module.exports = {
  ambilDaftar,
  ambilDetail,
  terbitkanManual,
};
