const { Joi } = require('../../middlewares/validasi');

module.exports = {
  // Skema validasi query daftar transaksi (filter opsional jenis_kas dan kategori)
  transaksi: {
    query: Joi.object({
      jenis_kas: Joi.string().valid('pemasukan', 'pengeluaran').allow('').label('jenis_kas')
        .messages({ 'any.only': 'jenis_kas harus pemasukan atau pengeluaran' }),
      kategori: Joi.string().max(50).allow('').label('Kategori'),
    }),
  },
  // Skema validasi query ringkasan keuangan (tanpa parameter query)
  ringkasan: { query: Joi.object({}) },
  // Skema validasi query tren keuangan (jumlah bulan 2-36, default 12)
  tren: { query: Joi.object({ bulan: Joi.number().integer().min(2).max(36).default(12).label('Jumlah bulan') }) },
};
