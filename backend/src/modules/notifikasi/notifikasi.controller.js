const notifikasiService = require('./notifikasi.service');

/**
 * Menangani error dari service dan mengirimkan respons JSON dengan status HTTP yang sesuai.
 * @param {import('express').Response} res - Objek respons Express.
 * @param {Error} err - Objek error yang ditangkap.
 * @returns {import('express').Response} Respons JSON gagal.
 */
const tanganiGalat = (res, err) => {
  if (err.statusCode) {
    return res.status(err.statusCode).json({ sukses: false, pesan: err.message });
  }
  console.error(err);
  return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
};

/**
 * Handler endpoint untuk mengambil daftar notifikasi milik pengguna yang sedang login.
 * @param {import('express').Request} req - Objek permintaan Express (mendukung query `belum_dibaca`).
 * @param {import('express').Response} res - Objek respons Express.
 * @returns {Promise<import('express').Response>} Respons JSON berisi daftar notifikasi.
 */
const daftarNotifikasi = async (req, res) => {
  const hanyaBelumDibaca = ['1', 'true'].includes(String(req.query.belum_dibaca));
  try {
    const data = await notifikasiService.ambilDaftar(req.user.akun_id, hanyaBelumDibaca);
    return res.json({ sukses: true, pesan: 'Notifikasi berhasil dimuat', data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

/**
 * Handler endpoint untuk menandai satu notifikasi tertentu sebagai sudah dibaca.
 * @param {import('express').Request} req - Objek permintaan Express dengan parameter `id`.
 * @param {import('express').Response} res - Objek respons Express.
 * @returns {Promise<import('express').Response>} Respons JSON konfirmasi keberhasilan.
 */
const tandaiDibaca = async (req, res) => {
  try {
    await notifikasiService.tandaiDibaca(req.params.id, req.user.akun_id);
    return res.json({ sukses: true, pesan: 'Notifikasi ditandai sudah dibaca' });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

/**
 * Handler endpoint untuk menandai seluruh notifikasi milik pengguna sebagai sudah dibaca.
 * @param {import('express').Request} req - Objek permintaan Express.
 * @param {import('express').Response} res - Objek respons Express.
 * @returns {Promise<import('express').Response>} Respons JSON berisi jumlah notifikasi yang diperbarui.
 */
const tandaiSemuaDibaca = async (req, res) => {
  try {
    const jumlah = await notifikasiService.tandaiSemuaDibaca(req.user.akun_id);
    return res.json({ sukses: true, pesan: `${jumlah} notifikasi ditandai sudah dibaca` });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

module.exports = { daftarNotifikasi, tandaiDibaca, tandaiSemuaDibaca };
