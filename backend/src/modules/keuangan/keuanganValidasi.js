const { Joi } = require('../../middlewares/validasi');

module.exports = {
  transaksi: {
    query: Joi.object({
      jenis_kas: Joi.string().valid('pemasukan', 'pengeluaran').allow('').label('jenis_kas')
        .messages({ 'any.only': 'jenis_kas harus pemasukan atau pengeluaran' }),
      kategori: Joi.string().max(50).allow('').label('Kategori'),
    }),
  },
  ringkasan: { query: Joi.object({}) },
  tren: { query: Joi.object({ bulan: Joi.number().integer().min(2).max(36).default(12).label('Jumlah bulan') }) },
};
