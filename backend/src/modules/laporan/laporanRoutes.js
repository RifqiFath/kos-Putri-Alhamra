const express = require('express');
const {
  daftarLaporan, detailLaporan, buatLaporan, ubahStatusLaporan, prediksiKategori,
  editLaporan, batalkanLaporan, koreksiKategori, konfirmasiKategori,
  daftarPenjaga, tugaskanPenjaga, unggahFoto, statusAI, ringkasanLaporan, periksaHasil,
} = require('./laporanController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');
const { uploadSatuFoto } = require('../../middlewares/uploadFoto');
const { validasi } = require('../../middlewares/validasi');
const S = require('./laporanValidasi');

const router = express.Router();

router.use(verifikasiToken); // semua endpoint laporan wajib login
// Urutan: login -> role -> (multer untuk foto) -> validasi Joi -> controller

// Route tanpa :id ditaruh di atas supaya tidak dianggap sebagai id
router.get('/', validasi(S.daftar), daftarLaporan);
router.get('/penjaga', cekRole('pemilik'), daftarPenjaga);
router.get('/ai/status', cekRole('pemilik'), statusAI);
router.get('/ringkasan', cekRole('pemilik', 'penjaga'), validasi(S.ringkasan), ringkasanLaporan); // data grafik
router.post('/prediksi', cekRole('penghuni', 'penjaga'), validasi(S.prediksi), prediksiKategori);
router.post('/', cekRole('penghuni', 'penjaga'), validasi(S.buat), buatLaporan);

router.get('/:id', validasi(S.detail), detailLaporan);
router.patch('/:id', cekRole('penghuni'), validasi(S.edit), editLaporan);                        // pelapor: edit (masih menunggu)
router.patch('/:id/batal', cekRole('penghuni'), validasi(S.batal), batalkanLaporan);                // pelapor: batalkan (masih menunggu)
router.post('/:id/foto', cekRole('penghuni', 'penjaga'), uploadSatuFoto('foto'), validasi(S.foto), unggahFoto);
router.patch('/:id/tugaskan', cekRole('pemilik'), validasi(S.tugaskan), tugaskanPenjaga);              // pemilik: tugaskan / pindahkan
router.patch('/:id/status', cekRole('penjaga'), validasi(S.status), ubahStatusLaporan);              // penjaga: kerjakan / tolak
router.patch('/:id/hasil', cekRole('pemilik'), validasi(S.hasil), periksaHasil);                    // pemilik: terima / minta ulang
router.patch('/:id/kategori', cekRole('pemilik', 'penjaga'), validasi(S.kategori), koreksiKategori);   // koreksi tebakan AI
router.patch('/:id/tinjau', cekRole('pemilik', 'penjaga'), validasi(S.tinjau), konfirmasiKategori);   // tebakan AI sudah benar

module.exports = router;
