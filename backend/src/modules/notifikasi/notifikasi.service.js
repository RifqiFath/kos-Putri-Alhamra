const notifikasiRepo = require('./notifikasi.repository');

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
 * Mengambil daftar notifikasi beserta total notifikasi yang belum dibaca untuk suatu akun.
 * @param {number} akunId - ID akun pengguna.
 * @param {boolean} hanyaBelumDibaca - Filter untuk hanya menampilkan notifikasi yang belum dibaca.
 * @returns {Promise<{notifikasi: Array<Object>, jumlah_belum_dibaca: number}>} Data daftar notifikasi dan jumlah yang belum dibaca.
 */
const ambilDaftar = async (akunId, hanyaBelumDibaca) => {
  const [notifikasi, jumlah_belum_dibaca] = await Promise.all([
    notifikasiRepo.ambilDaftarNotifikasi(akunId, hanyaBelumDibaca),
    notifikasiRepo.hitungBelumDibaca(akunId),
  ]);
  return { notifikasi, jumlah_belum_dibaca };
};

/**
 * Memvalidasi ID notifikasi dan menandai satu notifikasi sebagai sudah dibaca.
 * @param {string|number} idMentah - ID notifikasi dari parameter permintaan.
 * @param {number} akunId - ID akun pengguna yang sedang login.
 * @returns {Promise<void>}
 */
const tandaiDibaca = async (idMentah, akunId) => {
  const id = Number(idMentah);
  if (!Number.isInteger(id) || id < 1) {
    throw buatGalat(400, 'ID notifikasi tidak valid');
  }
  const terubah = await notifikasiRepo.tandaiSatuDibaca(id, akunId);
  if (!terubah) {
    throw buatGalat(404, 'Notifikasi tidak ditemukan');
  }
};

/**
 * Menandai semua notifikasi yang belum dibaca milik akun tertentu sebagai sudah dibaca.
 * @param {number} akunId - ID akun pengguna.
 * @returns {Promise<number>} Jumlah notifikasi yang ditandai sudah dibaca.
 */
const tandaiSemuaDibaca = async (akunId) => {
  return notifikasiRepo.tandaiSemuaDibaca(akunId);
};

module.exports = {
  ambilDaftar,
  tandaiDibaca,
  tandaiSemuaDibaca,
};
