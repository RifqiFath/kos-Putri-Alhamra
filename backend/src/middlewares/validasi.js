const Joi = require('joi');

// Middleware validasi memakai Joi. Dipasang SESUDAH verifikasiToken dan cekRole,
// jadi 401/403 tetap diperiksa lebih dulu. Format galat sama dengan seluruh API: { sukses:false, pesan }.
//
// Aturan umum:
//  - params dan query datang sebagai teks, jadi boleh dikonversi ("12" -> 12).
//  - body JSON TIDAK dikonversi (angka harus tetap angka, true/false tetap boolean).
//  - kolom yang tidak dikenal dibuang (stripUnknown), bukan ditolak, supaya frontend lama tidak patah.
//  - controller tetap memeriksa ulang input pentingnya (lapis kedua), Joi adalah lapis pertama.

const PESAN = {
  'any.required': '{#label} wajib diisi',
  'any.only': '{#label} tidak valid',
  'any.invalid': '{#label} tidak valid',
  'string.base': '{#label} harus berupa teks',
  'string.empty': '{#label} wajib diisi',
  'string.max': '{#label} maksimal {#limit} karakter',
  'string.pattern.base': '{#label} formatnya tidak valid',
  'number.base': '{#label} harus berupa angka',
  'number.integer': '{#label} harus berupa bilangan bulat',
  'number.positive': '{#label} harus lebih dari 0',
  'number.greater': '{#label} harus lebih dari {#limit}',
  'number.min': '{#label} minimal {#limit}',
  'number.max': '{#label} maksimal {#limit}',
  'number.unsafe': '{#label} tidak valid',
  'boolean.base': '{#label} harus true atau false',
  'object.base': 'Isi permintaan harus berupa objek JSON',
  'object.missing': 'Tidak ada pengaturan yang diubah',
};

const BAGIAN = ['params', 'query', 'body'];

const validasi = (skema) => (req, res, next) => {
  for (const bagian of BAGIAN) {
    if (!skema[bagian]) continue;
    const asal = req[bagian];
    const { value, error } = skema[bagian].validate(asal === undefined || asal === null ? {} : asal, {
      abortEarly: true,
      stripUnknown: true,
      convert: bagian !== 'body',
      messages: PESAN,
      errors: { wrap: { label: false } },
    });
    if (error) {
      return res.status(400).json({ sukses: false, pesan: error.details[0].message });
    }
    // Express 5: req.query hanya-baca, jadi hasil bersih disimpan di req.valid; body boleh ditimpa.
    req.valid = { ...(req.valid || {}), [bagian]: value };
    if (bagian === 'body') req.body = value;
  }
  return next();
};

// ---- blok bangunan skema yang dipakai bersama ----
const ID_MAKS = 2147483647; // batas integer PostgreSQL; di atas ini query akan error 500 bila tidak dicegah
const id = (label) => Joi.number().integer().positive().max(ID_MAKS).required().label(label);

const tanggalNyata = (label) => Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).custom((v, h) => {
  const [y, m, d] = v.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? v : h.error('any.invalid');
}).label(label);

// Teks opsional: panjang dihitung SESUDAH dipangkas spasi (sama seperti controller).
const teksOpsional = (label, maks) => Joi.string().allow('', null).custom((v, h) => (
  v !== null && v.trim().length > maks ? h.error('string.max', { limit: maks }) : v
)).label(label);

module.exports = { Joi, validasi, id, tanggalNyata, teksOpsional, ID_MAKS };
