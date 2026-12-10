const prediksiService = require('./prediksi.service');

/**
 * Menangani error dari layer service/repository dan mengirim respons JSON sesuai statusCode.
 * @param {import('express').Response} res - Objek response Express.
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
 * Handler GET /retensi untuk mengambil hasil prediksi risiko retensi penghuni aktif dari layanan AI.
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 */
const retensi = async (req, res) => {
  try {
    const data = await prediksiService.ambilPrediksiRetensi();
    const pesan = data.ai_tersedia
      ? 'Prediksi retensi penghuni berhasil dimuat'
      : 'Daftar penghuni dimuat (layanan prediksi AI sedang tidak tersedia)';
    return res.json({ sukses: true, pesan, data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

module.exports = { retensi };
