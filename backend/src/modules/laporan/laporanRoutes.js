const express = require('express');
const {
  daftarLaporan, detailLaporan, buatLaporan, ubahStatusLaporan,
} = require('./laporanController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');

const router = express.Router();

router.use(verifikasiToken); // semua endpoint laporan wajib login

router.get('/', daftarLaporan);
router.get('/:id', detailLaporan);
router.post('/', cekRole('penghuni', 'penjaga'), buatLaporan);
router.patch('/:id/status', cekRole('penjaga', 'pemilik'), ubahStatusLaporan);

module.exports = router;