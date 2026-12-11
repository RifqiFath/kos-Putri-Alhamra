const service = require('./tarif.service');

// Kirim respons error terstruktur ke klien (4xx untuk GalatBisnis, 500 untuk error tak terduga)
const balasGalat = (res, err) => {
  if (err instanceof service.GalatBisnis) return res.status(err.status).json({ sukses: false, pesan: err.message });
  console.error(err);
  return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
};

// Handler GET /tarif (pemilik, penjaga): kembalikan seluruh daftar tarif beserta diskon paketnya
const daftarTarif = async (req, res) => {
  try {
    const data = await service.daftarTarif();
    return res.json({ sukses: true, pesan: 'Daftar tarif berhasil dimuat', data });
  } catch (err) {
    return balasGalat(res, err);
  }
};

// Handler GET /tarif/hitung (pemilik): hitung pratinjau harga dan 3 jadwal pembayaran berdasarkan query kamar_id, tanggal_masuk, dan durasi_bulan
const pratinjauTarif = async (req, res) => {
  try {
    const data = await service.pratinjauTarif(req.query);
    return res.json({ sukses: true, pesan: 'Pratinjau tarif berhasil dihitung', data });
  } catch (err) {
    return balasGalat(res, err);
  }
};

// Handler PATCH /tarif/kamar/:kamarId/ac (pemilik): ubah status AC kamar (berlaku untuk tagihan berikutnya)
const ubahAcKamar = async (req, res) => {
  try {
    const { kamar, data } = await service.ubahAcKamar(req.params.kamarId, req.body);
    return res.json({
      sukses: true,
      pesan: `Kamar ${kamar.nomor_kamar} ditandai ${kamar.ac ? 'memakai AC' : 'tanpa AC'}`,
      data,
    });
  } catch (err) {
    return balasGalat(res, err);
  }
};

// Handler PATCH /tarif/hunian/:hunianId/paket (pemilik): ubah durasi paket pembayaran hunian aktif
const ubahPaketHunian = async (req, res) => {
  try {
    const { nomorKamar, durasi, data } = await service.ubahPaketHunian(req.params.hunianId, req.body);
    return res.json({
      sukses: true,
      pesan: `Paket bayar kamar ${nomorKamar} diubah menjadi ${durasi} bulan`,
      data,
    });
  } catch (err) {
    return balasGalat(res, err);
  }
};

module.exports = { daftarTarif, pratinjauTarif, ubahAcKamar, ubahPaketHunian };
