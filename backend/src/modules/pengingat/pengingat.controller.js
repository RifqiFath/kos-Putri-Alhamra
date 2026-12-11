const pengingatService = require('./pengingat.service');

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
 * Handler endpoint untuk mengambil konfigurasi pengingat tagihan saat ini.
 * @param {import('express').Request} req - Objek permintaan Express.
 * @param {import('express').Response} res - Objek respons Express.
 * @returns {Promise<import('express').Response>} Respons JSON berisi data pengaturan pengingat.
 */
const lihatPengaturan = async (req, res) => {
  try {
    const data = await pengingatService.lihatPengaturan();
    return res.json({ sukses: true, pesan: 'Pengaturan pengingat berhasil dimuat', data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

/**
 * Handler endpoint untuk memperbarui konfigurasi pengingat tagihan.
 * @param {import('express').Request} req - Objek permintaan Express berisi perubahan pengaturan di body.
 * @param {import('express').Response} res - Objek respons Express.
 * @returns {Promise<import('express').Response>} Respons JSON berisi pengaturan terbaru.
 */
const simpanPengaturan = async (req, res) => {
  try {
    const data = await pengingatService.simpanPengaturan(req.body);
    return res.json({ sukses: true, pesan: 'Pengaturan pengingat disimpan', data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

/**
 * Handler endpoint untuk memicu pengiriman pengingat tagihan secara manual.
 * @param {import('express').Request} req - Objek permintaan Express dengan opsional `tagihan_id` dan `hari_sebelum_jatuh_tempo`.
 * @param {import('express').Response} res - Objek respons Express.
 * @returns {Promise<import('express').Response>} Respons JSON berisi ringkasan hasil pengiriman.
 */
const kirimManual = async (req, res) => {
  try {
    const hasil = await pengingatService.kirimManual(req.body);
    return res.json({ sukses: true, pesan: hasil.pesan, data: hasil.data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

module.exports = { lihatPengaturan, simpanPengaturan, kirimManual };
