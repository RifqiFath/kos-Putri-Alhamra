const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { kirimPesan, riwayatSesi } = require('./chat.controller');
const { validasi } = require('../../middlewares/validasi');
const S = require('./chat.validasi');

const router = express.Router();

// Membuat handler rate-limiter yang mengembalikan respon HTTP 429 beserta pesan kustom.
// Parameter: pesan (string). Mengembalikan middleware handler Express (req, res).
const pesanBatas = (pesan) => (req, res) => res.status(429).json({ sukses: false, pesan });

const batasPerMenit = rateLimit({
  windowMs: 60 * 1000,
  limit: 15,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: pesanBatas('Terlalu banyak pertanyaan. Tunggu sebentar, lalu coba lagi.'),
});

const batasPerHari = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: 150,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: pesanBatas('Batas pertanyaan hari ini sudah tercapai. Silakan hubungi pemilik lewat WhatsApp.'),
});

const batasBaca = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: pesanBatas('Terlalu banyak permintaan. Coba lagi sebentar lagi.'),
});

// Rute chat asisten AI: kirim pesan (dengan batas per menit & per hari) dan ambil riwayat sesi
router.post('/', batasPerMenit, batasPerHari, validasi(S.kirim), kirimPesan);
router.get('/:sessionId', batasBaca, validasi(S.riwayat), riwayatSesi);

module.exports = router;
