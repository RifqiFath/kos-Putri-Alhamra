const kebersihanService = require('./kebersihan.service');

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
 * Handler GET /hari-ini untuk mengambil checklist kebersihan seluruh area pada hari ini.
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 */
const checklistHariIni = async (req, res) => {
  try {
    const data = await kebersihanService.ambilChecklistHariIni();
    return res.json({ sukses: true, pesan: 'Checklist kebersihan hari ini', data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

/**
 * Handler GET /riwayat untuk mengambil riwayat laporan kebersihan berdasarkan query parameter `hari`.
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 */
const riwayatKebersihan = async (req, res) => {
  try {
    const data = await kebersihanService.ambilRiwayat(req.query.hari);
    return res.json({ sukses: true, pesan: 'Riwayat kebersihan berhasil dimuat', data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

/**
 * Handler POST /:kode untuk mengirim atau memperbarui laporan kebersihan area beserta foto bukti.
 * @param {import('express').Request} req - Objek request Express (berisi params.kode, body.catatan, file, user).
 * @param {import('express').Response} res - Objek response Express.
 */
const kirimLaporanArea = async (req, res) => {
  try {
    const hasil = await kebersihanService.kirimLaporanArea({
      kode: req.params.kode,
      catatanMentah: req.body.catatan,
      file: req.file,
      petugasId: req.user.akun_id,
    });
    return res.status(hasil.statusCode).json({
      sukses: true,
      pesan: hasil.pesan,
      data: hasil.ringkasan,
    });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

/**
 * Handler DELETE /:kode untuk membatalkan laporan kebersihan hari ini pada area tertentu oleh petugas pembuatnya.
 * @param {import('express').Request} req - Objek request Express (berisi params.kode dan user).
 * @param {import('express').Response} res - Objek response Express.
 */
const batalkanLaporanArea = async (req, res) => {
  try {
    const data = await kebersihanService.batalkanLaporanArea({
      kode: req.params.kode,
      petugasId: req.user.akun_id,
    });
    return res.json({ sukses: true, pesan: 'Tanda bersih dibatalkan', data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

module.exports = {
  checklistHariIni,
  riwayatKebersihan,
  kirimLaporanArea,
  batalkanLaporanArea,
};
