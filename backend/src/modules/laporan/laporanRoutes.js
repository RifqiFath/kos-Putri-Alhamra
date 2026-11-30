const express = require('express');
const {
  daftarLaporan, detailLaporan, buatLaporan, ubahStatusLaporan, prediksiKategori,
  daftarPenjaga, tugaskanPenjaga, unggahFoto,
} = require('./laporanController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');
const { uploadSatuFoto } = require('../../middlewares/uploadFoto');

const router = express.Router();

router.use(verifikasiToken); // semua endpoint laporan wajib login

// Route tanpa :id ditaruh di atas supaya tidak dianggap sebagai id
router.get('/', daftarLaporan);
router.get('/penjaga', cekRole('pemilik'), daftarPenjaga);
router.post('/prediksi', cekRole('penghuni', 'penjaga'), prediksiKategori);
router.post('/', cekRole('penghuni', 'penjaga'), buatLaporan);

router.get('/:id', detailLaporan);
router.post('/:id/foto', cekRole('penghuni', 'penjaga'), uploadSatuFoto('foto'), unggahFoto);
router.patch('/:id/tugaskan', cekRole('pemilik'), tugaskanPenjaga);      // pemilik: tugaskan
router.patch('/:id/status', cekRole('penjaga'), ubahStatusLaporan);      // penjaga: kerjakan

module.exports = router;
