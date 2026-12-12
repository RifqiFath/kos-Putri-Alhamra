const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { retensi, kirimRingkasan } = require('./prediksi.controller');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');

const router = express.Router();

// Rate limiter ringan untuk mencegah pemanggilan batch prediksi AI berlebihan (30 request / menit per IP)
const batasPrediksi = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({
    sukses: false,
    pesan: 'Terlalu banyak permintaan prediksi retensi. Tunggu sebentar, lalu coba lagi.',
  }),
});

// Rate limiter khusus pengiriman ringkasan retensi ke Telegram/WA pemilik (5 request / 5 menit per IP)
const batasKirimRingkasan = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({
    sukses: false,
    pesan: 'Terlalu banyak permintaan kirim ringkasan. Tunggu beberapa menit sebelum mengirim lagi.',
  }),
});

// Semua endpoint prediksi retensi wajib terautentikasi
router.use(verifikasiToken);

// Endpoint prediksi retensi / AI Churn Risk penghuni aktif (khusus pemilik)
router.get('/retensi', cekRole('pemilik'), batasPrediksi, retensi);

// Endpoint kirim ringkasan retensi AI ke Telegram/WA pemilik (khusus pemilik)
router.post('/kirim-ringkasan', cekRole('pemilik'), batasKirimRingkasan, kirimRingkasan);

module.exports = router;
