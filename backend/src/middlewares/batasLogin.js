const { rateLimit } = require('express-rate-limit');

const pesan429 = (pesan) => (req, res) => res.status(429).json({ sukses: false, pesan });

// Maksimal 10 percobaan login GAGAL per 15 menit per alamat IP.
// Dihitung per IP (bukan per username), jadi orang lain tidak bisa sengaja mengunci akun pemilik.
const batasLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true, // login berhasil tidak dihitung
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: pesan429('Terlalu banyak percobaan login. Coba lagi dalam 15 menit.'),
});

// Maksimal 5 percobaan GAGAL ganti password per 15 menit per akun.
// Mencegah orang yang memegang token menebak-nebak password lama.
// Dipasang SETELAH verifikasiToken karena memakai req.user.
const batasGantiPassword = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `akun-${req.user.akun_id}`,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: pesan429('Terlalu banyak percobaan ganti password. Coba lagi dalam 15 menit.'),
});

module.exports = { batasLogin, batasGantiPassword };
