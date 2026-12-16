const { Joi, id, tanggalNyata, teksOpsional } = require('../../middlewares/validasi');

// Skema Joi modul penghuni (khusus pemilik). Batas panjang mengikuti kolom database:
// akun.nama 100, akun.username (email) 50, akun.no_hp 20, penghuni.asal_instansi 100,
// penghuni.kontak_darurat_nama 100, penghuni.kontak_darurat_hp 20.
// Service tetap memeriksa ulang aturan bisnis (email terpakai, kamar penuh, paket sesuai tarif).

const DURASI_BAYAR = [1, 2, 3, 6];
const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Teks wajib: tidak boleh kosong setelah dipangkas spasi, panjang dihitung sesudah dipangkas.
 * @param {string} label - Label field untuk pesan galat.
 * @param {number} maks - Panjang maksimal.
 * @returns {import('joi').StringSchema}
 */
const teksWajib = (label, maks) => Joi.string().custom((v, h) => {
  const t = v.trim();
  if (!t) return h.error('string.empty');
  return t.length > maks ? h.error('string.max', { limit: maks }) : v;
}).required().label(label);

module.exports = {
  daftar: {
    query: Joi.object({
      status: Joi.string().valid('aktif', 'keluar').allow('').label('Filter status')
        .messages({ 'any.only': "Filter status harus 'aktif' atau 'keluar'" }),
    }),
  },

  tambah: {
    body: Joi.object({
      nama: teksWajib('Nama', 100),
      email: Joi.string().custom((v, h) => {
        const t = v.trim();
        if (!t) return h.error('string.empty');
        if (t.length > 50) return h.error('string.max', { limit: 50 });
        return POLA_EMAIL.test(t) ? v : h.error('string.email');
      }).required().label('Email')
        .messages({ 'string.email': 'Format email tidak valid' }),
      kamar_id: id('Kamar').messages({
        'any.required': 'Pilih kamar untuk penghuni',
        'number.base': 'Pilih kamar untuk penghuni',
      }),
      tanggal_masuk: tanggalNyata('Tanggal masuk').required()
        .messages({ 'string.pattern.base': 'Tanggal masuk harus berformat YYYY-MM-DD' }),
      durasi_bayar_bulan: Joi.number().integer().valid(...DURASI_BAYAR).allow(null).label('Paket bayar')
        .messages({
          'any.only': `Paket bayar harus salah satu dari ${DURASI_BAYAR.join(', ')} bulan`,
          'number.base': `Paket bayar harus salah satu dari ${DURASI_BAYAR.join(', ')} bulan`,
        }),
      no_hp: teksOpsional('No. HP', 20),
      asal_instansi: teksOpsional('Asal instansi', 100),
      alamat_asal: teksOpsional('Alamat asal', 500),
      kontak_darurat_nama: teksOpsional('Nama kontak darurat', 100),
      kontak_darurat_hp: teksOpsional('No. HP kontak darurat', 20),
    }),
  },

  keluar: {
    params: Joi.object({ id: id('ID penghuni') }),
    body: Joi.object({
      tanggal_keluar: tanggalNyata('Tanggal keluar').required()
        .messages({ 'string.pattern.base': 'Tanggal keluar harus berformat YYYY-MM-DD' }),
    }),
  },

  resetPassword: {
    params: Joi.object({ id: id('ID penghuni') }),
  },
};
