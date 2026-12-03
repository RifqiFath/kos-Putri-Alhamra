const { Joi, teksOpsional } = require('../../middlewares/validasi');

// Skema Joi modul laporan kebersihan (lapis pertama).
// Apakah kode area terdaftar, foto wajib, dan "hanya laporan milik sendiri hari ini"
// tetap diperiksa di kebersihanController.

const paramsKode = Joi.object({
  kode: Joi.string().pattern(/^[a-z0-9_-]{1,30}$/).required().label('Kode area')
    .messages({ 'string.pattern.base': 'Area tidak dikenal' }),
});

module.exports = {
  // GET /kebersihan/riwayat?hari=7   (1-90 hari)
  riwayat: {
    query: Joi.object({ hari: Joi.number().integer().min(1).max(90).label('Jumlah hari') }),
  },

  // POST /kebersihan/:kode   (multipart: foto + catatan; semua field berupa teks)
  kirim: {
    params: paramsKode,
    body: Joi.object({ catatan: teksOpsional('Catatan', 300) }),
  },

  // DELETE /kebersihan/:kode
  batal: { params: paramsKode },
};
