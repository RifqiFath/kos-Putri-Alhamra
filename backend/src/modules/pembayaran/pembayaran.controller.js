const service = require('./pembayaran.service');

// Kirim respons error terstruktur ke klien (4xx untuk GalatBisnis, 500 untuk error tak terduga)
const balasGalat = (res, err) => {
  if (err instanceof service.GalatBisnis) return res.status(err.status).json({ sukses: false, pesan: err.message });
  console.error(err);
  return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
};

// Handler POST /pembayaran/:tagihanId/bukti (penghuni): unggah bukti transfer dan kembalikan data tagihan terbaru (201)
const unggahBukti = async (req, res) => {
  try {
    const data = await service.unggahBukti({
      tagihanId: req.params.tagihanId,
      body: req.body,
      user: req.user,
    });
    return res.status(201).json({ sukses: true, pesan: 'Bukti transfer terkirim, menunggu verifikasi pemilik', data });
  } catch (err) {
    return balasGalat(res, err);
  }
};

// Handler PATCH /pembayaran/:tagihanId/verifikasi (pemilik): setujui atau tolak bukti pembayaran dan kembalikan hasil verifikasi
const verifikasi = async (req, res) => {
  try {
    const { setuju, data } = await service.verifikasi({
      tagihanId: req.params.tagihanId,
      body: req.body,
      user: req.user,
    });
    return res.json({
      sukses: true,
      pesan: setuju
        ? 'Pembayaran sewa berhasil diverifikasi dan tercatat ke kas masuk.'
        : 'Pembayaran sewa telah ditolak dengan catatan alasan.',
      data,
    });
  } catch (err) {
    return balasGalat(res, err);
  }
};

module.exports = { unggahBukti, verifikasi };
