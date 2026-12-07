const { Joi, id, tanggalNyata, teksOpsional } = require('../../middlewares/validasi');

const KATEGORI = ['listrik_air', 'gaji_staff', 'perbaikan', 'kebersihan', 'lain_lain'];
/**
 * Membuat aturan validasi Joi untuk angka nominal pengeluaran (lebih dari 0 hingga 10 miliar).
 * @param {string} label - Label field untuk pesan error validasi.
 * @returns {import('joi').NumberSchema} Skema validasi angka Joi.
 */
const nominal = (label) => Joi.number().greater(0).max(1e10).label(label);

module.exports = {
  // Skema validasi endpoint catat pengeluaran (mewajibkan salah satu dari nominal atau jumlah)
  catat: {
    body: Joi.object({
      kategori: Joi.string().valid(...KATEGORI).required().label('Kategori')
        .messages({
          'any.only': `Kategori harus salah satu dari: ${KATEGORI.join(', ')}`,
          'any.required': `Kategori harus salah satu dari: ${KATEGORI.join(', ')}`,
        }),
      nominal: nominal('Nominal'),
      jumlah: nominal('Nominal'),
      keterangan: teksOpsional('Keterangan', 500),
      tanggal_transaksi: tanggalNyata('Tanggal').allow(null),
      tanggal: tanggalNyata('Tanggal').allow(null),
    }).or('nominal', 'jumlah').messages({ 'object.missing': 'Nominal harus berupa angka lebih dari 0' }),
  },
  // Skema validasi endpoint batalkan pengeluaran (validasi ID di params dan alasan wajib di body)
  batalkan: {
    params: Joi.object({ id: id('ID pengeluaran') }),
    body: Joi.object({
      // Validator kustom untuk memastikan alasan tidak kosong setelah di-trim dan maksimal 500 karakter
      alasan: Joi.string().custom((v, h) => {
        if (!v.trim()) return h.error('string.empty');
        return v.trim().length > 500 ? h.error('string.max', { limit: 500 }) : v;
      }).required().label('Alasan pembatalan').messages({ 'any.required': 'Alasan pembatalan wajib diisi' }),
    }),
  },
};
