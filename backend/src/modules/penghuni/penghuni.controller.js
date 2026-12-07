const penghuniService = require('./penghuni.service');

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
 * Handler endpoint untuk mengambil daftar penghuni berdasarkan status ('aktif' atau 'keluar').
 * @param {import('express').Request} req - Objek permintaan Express dengan query `status`.
 * @param {import('express').Response} res - Objek respons Express.
 * @returns {Promise<import('express').Response>} Respons JSON berisi daftar penghuni.
 */
const daftarPenghuni = async (req, res) => {
  try {
    const data = await penghuniService.ambilDaftar(req.query.status);
    return res.json({ sukses: true, pesan: 'Daftar penghuni berhasil dimuat', data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

/**
 * Handler endpoint untuk mendaftarkan penghuni baru sekaligus membuat akun dan huniannya.
 * @param {import('express').Request} req - Objek permintaan Express berisi data penghuni di body.
 * @param {import('express').Response} res - Objek respons Express.
 * @returns {Promise<import('express').Response>} Respons JSON status 201 berisi info akun baru.
 */
const tambahPenghuni = async (req, res) => {
  try {
    const hasil = await penghuniService.tambahPenghuni(req.body);
    return res.status(201).json({ sukses: true, pesan: hasil.pesan, data: hasil.data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

/**
 * Handler endpoint untuk mengakhiri hunian aktif penghuni dan mencatat tanggal keluar.
 * @param {import('express').Request} req - Objek permintaan Express dengan param `id` dan body `tanggal_keluar`.
 * @param {import('express').Response} res - Objek respons Express.
 * @returns {Promise<import('express').Response>} Respons JSON konfirmasi dan jumlah tunggakan.
 */
const akhiriHunian = async (req, res) => {
  try {
    const hasil = await penghuniService.akhiriHunian(req.params.id, (req.body || {}).tanggal_keluar);
    return res.json({ sukses: true, pesan: hasil.pesan, data: hasil.data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

/**
 * Handler endpoint untuk mereset password penghuni ke password sementara yang baru.
 * @param {import('express').Request} req - Objek permintaan Express dengan param `id`.
 * @param {import('express').Response} res - Objek respons Express.
 * @returns {Promise<import('express').Response>} Respons JSON berisi email dan password sementara baru.
 */
const resetPassword = async (req, res) => {
  try {
    const hasil = await penghuniService.resetPassword(req.params.id);
    return res.json({ sukses: true, pesan: hasil.pesan, data: hasil.data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

module.exports = { daftarPenghuni, tambahPenghuni, akhiriHunian, resetPassword };
