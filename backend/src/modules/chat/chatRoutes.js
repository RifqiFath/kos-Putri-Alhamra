const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { kirimPesan, riwayatSesi } = require('./chatController');
const { validasi } = require('../../middlewares/validasi');
const S = require('./chatValidasi');

const router = express.Router();

// Endpoint publik (tanpa login), jadi dibatasi per alamat IP supaya kuota Gemini tidak dihabiskan orang.
// server.js memakai app.set('trust proxy', 1), jadi saat di-deploy yang terbaca adalah IP pengunjung.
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

router.post('/', batasPerMenit, batasPerHari, validasi(S.kirim), kirimPesan);
router.get('/:sessionId', batasBaca, validasi(S.riwayat), riwayatSesi);

module.exports = router;
