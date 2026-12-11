const kamarService = require('./kamar.service');

// Handler endpoint GET / untuk memuat seluruh daftar kamar beserta penghuni dan laporan aktifnya.
// Parameter: req (Express Request), res (Express Response). Mengembalikan respon JSON daftar kamar.
const daftarKamar = async (req, res) => {
  try {
    const data = await kamarService.ambilSemuaKamar();
    return res.json({
      sukses: true,
      pesan: 'Data kamar berhasil dimuat',
      data,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

module.exports = { daftarKamar };
