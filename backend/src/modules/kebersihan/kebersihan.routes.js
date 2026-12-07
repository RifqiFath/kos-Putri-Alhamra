const express = require('express');
const {
  checklistHariIni,
  riwayatKebersihan,
  kirimLaporanArea,
  batalkanLaporanArea,
} = require('./kebersihan.controller');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');
const { uploadSatuFoto } = require('../../middlewares/uploadFoto');
const { validasi } = require('../../middlewares/validasi');
const S = require('./kebersihan.validasi');

const router = express.Router();
// Semua endpoint kebersihan wajib terautentikasi
router.use(verifikasiToken);

// Role yang diizinkan melihat checklist dan riwayat kebersihan
const bolehLihat = cekRole('pemilik', 'penjaga', 'kebersihan');

// Endpoint mengambil checklist kebersihan hari ini
router.get('/hari-ini', bolehLihat, checklistHariIni);
// Endpoint mengambil riwayat kebersihan dalam rentang jumlah hari tertentu
router.get('/riwayat', bolehLihat, validasi(S.riwayat), riwayatKebersihan);
// Endpoint petugas kebersihan mengirim atau memperbarui laporan area beserta unggahan foto
router.post('/:kode', cekRole('kebersihan'), uploadSatuFoto('foto'), validasi(S.kirim), kirimLaporanArea);
// Endpoint petugas kebersihan membatalkan laporan area hari ini
router.delete('/:kode', cekRole('kebersihan'), validasi(S.batal), batalkanLaporanArea);

module.exports = router;
