const { Joi, id, teksOpsional } = require('../../middlewares/validasi');

// 5 MB gambar menjadi sekitar 7 juta karakter base64; sisanya (jenis, ukuran asli) diperiksa service.
const MAKS_KARAKTER_BUKTI = 7600000;

module.exports = {
  // Skema validasi untuk unggah bukti transfer oleh penghuni
  unggah: {
    params: Joi.object({ tagihanId: id('ID tagihan') }),
    body: Joi.object({
      bukti_transfer_url: Joi.string().max(MAKS_KARAKTER_BUKTI).required().label('Bukti transfer')
        .messages({ 'string.max': 'Ukuran gambar melebihi batas 5 MB.' }),
      catatan_penghuni: teksOpsional('Catatan', 500),
    }),
  },
  // Skema validasi untuk verifikasi pembayaran oleh pemilik (wajib menyertakan alasan jika aksi TOLAK)
  verifikasi: {
    params: Joi.object({ tagihanId: id('ID tagihan') }),
    body: Joi.object({
      aksi: Joi.string().custom((v, h) => (['SETUJUI', 'TOLAK'].includes(v.toUpperCase()) ? v : h.error('any.invalid')))
        .required().label('Aksi').messages({ 'any.invalid': 'Aksi harus SETUJUI atau TOLAK' }),
      alasan_penolakan: teksOpsional('Alasan penolakan', 500),
    }).custom((b, h) => (
      b.aksi.toUpperCase() === 'TOLAK' && !String(b.alasan_penolakan || '').trim()
        ? h.message('Alasan penolakan wajib diisi') : b
    )),
  },
};
