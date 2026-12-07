const { Joi, teksOpsional } = require('../../middlewares/validasi');

// Skema validasi parameter URL kode area kebersihan (alfanumerik, underscore, atau tanda hubung, 1-30 karakter)
const paramsKode = Joi.object({
  kode: Joi.string().pattern(/^[a-z0-9_-]{1,30}$/).required().label('Kode area')
    .messages({ 'string.pattern.base': 'Area tidak dikenal' }),
});

module.exports = {
// Skema validasi endpoint riwayat: membatasi query `hari` antara 1 hingga 90 hari
  riwayat: {
    query: Joi.object({ hari: Joi.number().integer().min(1).max(90).label('Jumlah hari') }),
  },
// Skema validasi endpoint kirim laporan area: validasi kode area di params dan catatan opsional di body
  kirim: {
    params: paramsKode,
    body: Joi.object({ catatan: teksOpsional('Catatan', 300) }),
  },
// Skema validasi endpoint batal laporan area: hanya memvalidasi kode area di params
  batal: { params: paramsKode },
};
