const pengeluaranService = require('./pengeluaran.service');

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
 * Handler POST / untuk mencatat pengeluaran baru oleh pemilik atau penjaga.
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 */
const catatPengeluaran = async (req, res) => {
  try {
    const data = await pengeluaranService.catatPengeluaran(req.body, req.user.akun_id);
    return res.status(201).json({ sukses: true, pesan: 'Pengeluaran berhasil dicatat', data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

/**
 * Handler PATCH /:id/batalkan untuk membatalkan catatan pengeluaran berdasarkan ID.
 * @param {import('express').Request} req - Objek request Express (berisi params.id, body.alasan, user).
 * @param {import('express').Response} res - Objek response Express.
 */
const batalkanPengeluaran = async (req, res) => {
  try {
    const data = await pengeluaranService.batalkanPengeluaran(req.params.id, req.body, req.user.akun_id);
    return res.json({ sukses: true, pesan: 'Pengeluaran dibatalkan', data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

module.exports = { catatPengeluaran, batalkanPengeluaran };
