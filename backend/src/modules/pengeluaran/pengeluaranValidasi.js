const { Joi, id, tanggalNyata, teksOpsional } = require('../../middlewares/validasi');

const KATEGORI = ['listrik_air', 'gaji_staff', 'perbaikan', 'kebersihan', 'lain_lain'];
const nominal = (label) => Joi.number().greater(0).max(1e10).label(label);

module.exports = {
  catat: {
    body: Joi.object({
      kategori: Joi.string().valid(...KATEGORI).required().label('Kategori')
        .messages({ 'any.only': `Kategori harus salah satu dari: ${KATEGORI.join(', ')}`, 'any.required': `Kategori harus salah satu dari: ${KATEGORI.join(', ')}` }),
      nominal: nominal('Nominal'),
      jumlah: nominal('Nominal'),
      keterangan: teksOpsional('Keterangan', 500),
      tanggal_transaksi: tanggalNyata('Tanggal').allow(null),
      tanggal: tanggalNyata('Tanggal').allow(null),
    }).or('nominal', 'jumlah').messages({ 'object.missing': 'Nominal harus berupa angka lebih dari 0' }),
    // Catatan: larangan tanggal masa depan tetap di controller karena butuh jam WIB server.
  },
  batalkan: {
    params: Joi.object({ id: id('ID pengeluaran') }),
    body: Joi.object({
      alasan: Joi.string().custom((v, h) => {
        if (!v.trim()) return h.error('string.empty');
        return v.trim().length > 500 ? h.error('string.max', { limit: 500 }) : v;
      }).required().label('Alasan pembatalan').messages({ 'any.required': 'Alasan pembatalan wajib diisi' }),
    }),
  },
};
