const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { daftarFaq } = require('./faq.controller');

const router = express.Router();

// Endpoint publik (landing page, tanpa login), jadi dibatasi per alamat IP.
const batasBaca = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) =>
    res.status(429).json({ sukses: false, pesan: 'Terlalu banyak permintaan. Coba lagi sebentar lagi.' }),
});

// Rute FAQ: mengambil FAQ aktif dari database (publik)
router.get('/', batasBaca, daftarFaq);

module.exports = router;
