const { rateLimit } = require('express-rate-limit');

// Maksimal 10 percobaan login GAGAL per 15 menit per alamat IP.
// Dihitung per IP (bukan per username), jadi orang lain tidak bisa sengaja mengunci akun pemilik.
const batasLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true, // login berhasil tidak dihitung
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({
    sukses: false,
    pesan: 'Terlalu banyak percobaan login. Coba lagi dalam 15 menit.',
  }),
});

module.exports = { batasLogin };
