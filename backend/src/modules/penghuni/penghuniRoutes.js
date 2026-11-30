const express = require('express');
const {
  daftarPenghuni, tambahPenghuni, akhiriHunian, resetPassword,
} = require('./penghuniController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');

const router = express.Router();

// Semua fitur kelola penghuni khusus pemilik
router.use(verifikasiToken, cekRole('pemilik'));

router.get('/', daftarPenghuni);
router.post('/', tambahPenghuni);
router.patch('/:id/keluar', akhiriHunian);
router.post('/:id/reset-password', resetPassword);

module.exports = router;
