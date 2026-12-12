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
    const paksa = req.query.paksa === '1' || req.query.paksa === 'true';
    const data = await prediksiService.ambilPrediksiRetensi({ paksa });
    const pesan = data.ai_tersedia
      ? 'Prediksi retensi penghuni berhasil dimuat'
      : 'Daftar penghuni dimuat (layanan prediksi AI sedang tidak tersedia)';
    return res.json({ sukses: true, pesan, data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

/**
 * Handler POST /kirim-ringkasan untuk mengirim ringkasan penghuni berisiko ke Telegram/WA pemilik.
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 */
const kirimRingkasan = async (req, res) => {
  try {
    const data = await prediksiService.kirimRingkasanRetensiKanal();
    let pesan = 'Ringkasan retensi diproses.';
    if (data.duplikat) {
      pesan = 'Ringkasan baru saja dikirim dalam 1 menit terakhir.';
    } else if (data.terkirim_telegram > 0 || data.terkirim_whatsapp > 0) {
      pesan = 'Ringkasan retensi berhasil dikirim ke Telegram/WA pemilik.';
    } else {
      pesan = 'Kanal Telegram/WA belum dikonfigurasi pada layanan AI.';
    }
    return res.json({ sukses: true, pesan, data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

module.exports = { retensi, kirimRingkasan };
