const { Joi, id } = require('../../middlewares/validasi');

const STATUS_UI = ['belum_bayar', 'menunggu_verifikasi', 'lunas', 'ditolak'];

module.exports = {
  // Validasi query filter status pada daftar tagihan
  daftar: { query: Joi.object({ status: Joi.string().valid(...STATUS_UI).allow('').label('Filter status') }) },
  // Validasi parameter ID tagihan pada endpoint detail
  detail: { params: Joi.object({ id: id('ID tagihan') }) },
  // Validasi body kosong untuk endpoint terbitkan tagihan manual
  terbitkan: { body: Joi.object({}) },
};
