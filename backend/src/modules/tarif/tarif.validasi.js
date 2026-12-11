const { Joi, id, tanggalNyata } = require('../../middlewares/validasi');

const DURASI = [1, 2, 3, 6];
const pesanDurasi = `durasi_bulan harus salah satu dari ${DURASI.join(', ')}`;
// Buat validator Joi untuk durasi_bulan agar hanya menerima pilihan paket yang tersedia (1, 2, 3, atau 6 bulan)
const durasi = () => Joi.number().integer().valid(...DURASI).label('durasi_bulan')
  .messages({ 'any.only': pesanDurasi, 'number.base': pesanDurasi, 'number.integer': pesanDurasi });

module.exports = {
  daftar: { query: Joi.object({}) },
  hitung: {
    query: Joi.object({
      kamar_id: id('kamar_id'),
      tanggal_masuk: tanggalNyata('tanggal_masuk').required(),
      durasi_bulan: durasi().default(1),
    }),
  },
  ubahAc: { params: Joi.object({ kamarId: id('ID kamar') }), body: Joi.object({ ac: Joi.boolean().required().label('ac') }) },
  ubahPaket: { params: Joi.object({ hunianId: id('ID hunian') }), body: Joi.object({ durasi_bulan: durasi().required() }) },
};
