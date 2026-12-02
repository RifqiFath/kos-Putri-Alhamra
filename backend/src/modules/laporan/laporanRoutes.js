const express = require('express');
const {
  daftarLaporan, detailLaporan, buatLaporan, ubahStatusLaporan, prediksiKategori,
  editLaporan, batalkanLaporan, koreksiKategori,
  daftarPenjaga, tugaskanPenjaga, unggahFoto, statusAI,
} = require('./laporanController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');
const { uploadSatuFoto } = require('../../middlewares/uploadFoto');

const router = express.Router();

router.use(verifikasiToken); // semua endpoint laporan wajib login

// Route tanpa :id ditaruh di atas supaya tidak dianggap sebagai id
router.get('/', daftarLaporan);
router.get('/penjaga', cekRole('pemilik'), daftarPenjaga);
router.get('/ai/status', cekRole('pemilik'), statusAI);
router.post('/prediksi', cekRole('penghuni', 'penjaga'), prediksiKategori);
router.post('/', cekRole('penghuni', 'penjaga'), buatLaporan);

router.get('/:id', detailLaporan);
router.patch('/:id', cekRole('penghuni'), editLaporan);                          // pelapor: edit (masih menunggu)
router.patch('/:id/batal', cekRole('penghuni'), batalkanLaporan);                // pelapor: batalkan (masih menunggu)
router.post('/:id/foto', cekRole('penghuni', 'penjaga'), uploadSatuFoto('foto'), unggahFoto);
router.patch('/:id/tugaskan', cekRole('pemilik'), tugaskanPenjaga);              // pemilik: tugaskan / pindahkan
router.patch('/:id/status', cekRole('penjaga'), ubahStatusLaporan);              // penjaga: kerjakan / tolak
router.patch('/:id/kategori', cekRole('pemilik', 'penjaga'), koreksiKategori);   // koreksi tebakan AI

module.exports = router;
