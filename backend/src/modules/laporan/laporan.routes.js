const express = require('express');
const {
  daftarLaporan, detailLaporan, buatLaporan, ubahStatusLaporan, prediksiKategori,
  editLaporan, batalkanLaporan, koreksiKategori, konfirmasiKategori,
  daftarPenjaga, tugaskanPenjaga, unggahFoto, statusAI, ringkasanLaporan, periksaHasil,
} = require('./laporan.controller');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');
const { uploadSatuFoto } = require('../../middlewares/uploadFoto');
const { validasi } = require('../../middlewares/validasi');
const S = require('./laporan.validasi');

const router = express.Router();

router.use(verifikasiToken); // semua endpoint di bawah ini butuh token login

// Rute tetap harus di atas /:id supaya "penjaga" atau "ai" tidak dianggap sebagai id
router.get('/', validasi(S.daftar), daftarLaporan);
router.get('/penjaga', cekRole('pemilik'), daftarPenjaga);
router.get('/ai/status', cekRole('pemilik'), statusAI);
router.get('/ringkasan', cekRole('pemilik', 'penjaga'), validasi(S.ringkasan), ringkasanLaporan);
router.post('/prediksi', validasi(S.prediksi), prediksiKategori); // pratinjau klasifikasi AI
router.post('/', validasi(S.buat), buatLaporan);
router.get('/:id', validasi(S.detail), detailLaporan);
router.patch('/:id', cekRole('penghuni'), validasi(S.edit), editLaporan);                                      // penghuni: edit selama menunggu
router.patch('/:id/batal', cekRole('penghuni'), validasi(S.batal), batalkanLaporan);                          // penghuni: batalkan selama menunggu
router.post('/:id/foto', uploadSatuFoto('foto'), validasi(S.foto), unggahFoto);                               // lampirkan foto (kerusakan / proses / hasil)
router.patch('/:id/tugaskan', cekRole('pemilik'), validasi(S.tugaskan), tugaskanPenjaga);                     // pemilik: tugaskan ke penjaga
router.patch('/:id/status', cekRole('penjaga'), validasi(S.status), ubahStatusLaporan);                       // penjaga: proses / selesai / tolak
router.patch('/:id/hasil', cekRole('pemilik'), validasi(S.hasil), periksaHasil);                              // pemilik: terima / minta perbaikan ulang
router.patch('/:id/kategori', cekRole('pemilik', 'penjaga'), validasi(S.kategori), koreksiKategori);          // pemilik & penjaga: koreksi kategori AI
router.patch('/:id/tinjau', cekRole('pemilik', 'penjaga'), validasi(S.tinjau), konfirmasiKategori);           // pemilik & penjaga: konfirmasi tebakan AI

module.exports = router;
