const express = require('express');
const {
  daftarLaporan, detailLaporan, buatLaporan, ubahStatusLaporan, prediksiKategori,
  daftarPenjaga, tugaskanPenjaga,
} = require('./laporanController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');

const router = express.Router();

router.use(verifikasiToken); // semua endpoint laporan wajib login


router.get('/', daftarLaporan);
router.get('/penjaga', cekRole('pemilik'), daftarPenjaga);
router.post('/prediksi', cekRole('penghuni', 'penjaga'), prediksiKategori);
router.post('/', cekRole('penghuni', 'penjaga'), buatLaporan);

router.get('/:id', detailLaporan);
router.patch('/:id/tugaskan', cekRole('pemilik'), tugaskanPenjaga);      // pemilik: tugaskan
router.patch('/:id/status', cekRole('penjaga'), ubahStatusLaporan);      // penjaga: kerjakan

module.exports = router;
