const keuanganService = require('./keuangan.service');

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
 * Handler GET /transaksi untuk mengambil daftar transaksi buku kas sesuai filter dan hak akses role.
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 */
const daftarTransaksi = async (req, res) => {
  try {
    const data = await keuanganService.ambilDaftarTransaksi(req.query, req.user);
    return res.json({ sukses: true, pesan: 'Buku kas berhasil dimuat', data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

/**
 * Handler GET /ringkasan untuk mengambil ringkasan keuangan, saldo bersih, dan status tagihan kamar.
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 */
const ringkasan = async (req, res) => {
  try {
    const data = await keuanganService.ambilRingkasan();
    return res.json({ sukses: true, pesan: 'Ringkasan keuangan berhasil dimuat', data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

/**
 * Handler GET /tren untuk mengambil data tren pemasukan dan pengeluaran bulanan.
 * @param {import('express').Request} req - Objek request Express (berisi query `bulan` yang sudah divalidasi).
 * @param {import('express').Response} res - Objek response Express.
 */
const tren = async (req, res) => {
  try {
    const jumlahBulan = req.valid?.query?.bulan ?? 12;
    const data = await keuanganService.ambilTren(jumlahBulan);
    return res.json({ sukses: true, pesan: 'Tren keuangan berhasil dimuat', data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

module.exports = { daftarTransaksi, ringkasan, tren };
