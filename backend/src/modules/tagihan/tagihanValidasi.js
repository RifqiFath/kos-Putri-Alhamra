const { Joi, id } = require('../../middlewares/validasi');

const STATUS_UI = ['belum_bayar', 'menunggu_verifikasi', 'lunas', 'ditolak'];

module.exports = {
  daftar: { query: Joi.object({ status: Joi.string().valid(...STATUS_UI).allow('').label('Filter status') }) },
  detail: { params: Joi.object({ id: id('ID tagihan') }) },
  terbitkan: { body: Joi.object({}) },
};
