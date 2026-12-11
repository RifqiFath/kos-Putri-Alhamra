const tagihanService = require('./tagihan.service');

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
 * Handler endpoint untuk mengambil daftar tagihan milik penghuni atau seluruh tagihan untuk pemilik.
 * @param {import('express').Request} req - Objek permintaan Express dengan query opsional `status`.
 * @param {import('express').Response} res - Objek respons Express.
 * @returns {Promise<import('express').Response>} Respons JSON berisi daftar tagihan.
 */
const daftarTagihan = async (req, res) => {
  try {
    const data = await tagihanService.ambilDaftar({
      akunId: req.user.akun_id,
      role: req.user.role,
      status: req.query.status,
    });
    return res.json({ sukses: true, pesan: 'Daftar tagihan berhasil dimuat', data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

/**
 * Handler endpoint untuk mengambil detail satu tagihan beserta riwayat bukti pembayarannya.
 * @param {import('express').Request} req - Objek permintaan Express dengan parameter `id`.
 * @param {import('express').Response} res - Objek respons Express.
 * @returns {Promise<import('express').Response>} Respons JSON berisi detail tagihan.
 */
const detailTagihan = async (req, res) => {
  try {
    const data = await tagihanService.ambilDetail({
      idMentah: req.params.id,
      akunId: req.user.akun_id,
      role: req.user.role,
    });
    return res.json({ sukses: true, pesan: 'Detail tagihan berhasil dimuat', data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

/**
 * Handler endpoint untuk memicu penerbitan tagihan baru secara manual oleh pemilik kos.
 * @param {import('express').Request} req - Objek permintaan Express.
 * @param {import('express').Response} res - Objek respons Express.
 * @returns {Promise<import('express').Response>} Respons JSON berisi daftar tagihan yang baru diterbitkan.
 */
const terbitkan = async (req, res) => {
  try {
    const data = await tagihanService.terbitkanManual();
    return res.json({
      sukses: true,
      pesan: data.length
        ? `${data.length} tagihan baru diterbitkan`
        : 'Tidak ada tagihan baru yang perlu diterbitkan',
      data,
    });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

module.exports = { daftarTagihan, detailTagihan, terbitkan };
